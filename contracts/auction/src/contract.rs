use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, Bytes, BytesN, Env, Symbol, Vec,
};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_contract_utils::pausable::{self as pausable, Pausable};
use stellar_macros::{only_admin, only_role, when_not_paused};
use usance_clearing::{
    add_bid, add_offer, bid_fill, clear, offer_fill, Clearing, ClearingError, Marginal, Outcome,
    MAX_TICK,
};
use usance_fenwick::{prefix_sum, total};
use usance_interfaces::{
    auction::{AuctionView, Observation},
    locker::{LiquidationParams, LockerClient, SeriesParams},
    oracle::read_price,
    token::try_pay,
};
use usance_math::{
    bps_ceil, claim_face, collateral_value, margin_requirement, repurchase_price, simple_interest,
    MathError, Rounding,
};

use crate::{
    commitment::{commitment, Key},
    errors::Error,
    events::{
        AuctionCancelled, AuctionCleared, AuctionCreated, AuctionFailed, CommitCancelled,
        Committed, HeldPaymentWithdrawn, LockerSet, MarketPaused, MarketSet, PaymentHeld, Refunded,
        ReserveWithdrawn, Revealed, ScheduleAdded, ScheduleEnded, ScheduledAuctionOpened, Settled,
        Voided,
    },
    storage::{self, Tree},
    types::{
        Auction, AuctionConfig, AuctionStatus, Calendar, ClearingResult, Market, Order, OrderKey,
        OrderStatus, Origin, Phase, Schedule, Side, Terms, Window,
    },
};

const BPS: u32 = 10_000;
const GUARDIAN: &str = "guardian";
const DAY: u64 = 86_400;
const MAX_HORIZON: u64 = 183 * DAY;
const MAX_SLOTS: u32 = 183;
const MAX_SEALED: u32 = 1_024;

#[contract]
pub struct AuctionContract;

#[contractimpl]
impl AuctionContract {
    pub fn __constructor(e: &Env, admin: Address, guardian: Address, oracle: Address) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, GUARDIAN), &admin);
        storage::set_oracle(e, &oracle);
    }

    /// Names the locker built for this auction. Admin only, once.
    #[only_admin]
    pub fn set_locker(e: &Env, locker: Address) -> Result<(), Error> {
        if storage::get_locker(e).is_some() {
            return Err(Error::LockerAlreadySet);
        }
        if LockerClient::new(e, &locker).auction() != e.current_contract_address() {
            return Err(Error::WrongLocker);
        }
        storage::set_locker(e, &locker);
        LockerSet { locker }.publish(e);
        Ok(())
    }

    /// Opens a new auction with fixed terms and times, priced by the guard. Admin only.
    #[only_admin]
    #[when_not_paused]
    pub fn create_auction(e: &Env, terms: Terms, window: Window) -> Result<u32, Error> {
        create(e, config_of(e, terms, window)?, Origin::Single)
    }

    /// Sets the terms the next scheduled auctions of a market open with. Admin only.
    #[only_admin]
    pub fn set_market(e: &Env, terms: Terms) -> Result<(), Error> {
        validate_terms(&terms)?;
        let paused = storage::get_market(
            e,
            &terms.purchase_token,
            &terms.collateral_token,
            terms.term_days,
        )
        .is_some_and(|market| market.paused);
        storage::set_market(
            e,
            &Market {
                terms: terms.clone(),
                paused,
            },
        );
        MarketSet {
            purchase_token: terms.purchase_token.clone(),
            collateral_token: terms.collateral_token.clone(),
            terms,
        }
        .publish(e);
        Ok(())
    }

    /// Stops new scheduled auctions of a market at once. Admin or guardian.
    pub fn pause_market(
        e: &Env,
        purchase_token: Address,
        collateral_token: Address,
        term_days: u32,
        caller: Address,
    ) -> Result<(), Error> {
        ensure_admin_or_guardian(e, &caller);
        set_paused(e, purchase_token, collateral_token, term_days, true)
    }

    /// Lets a paused market open scheduled auctions again. Admin only.
    #[only_admin]
    pub fn resume_market(
        e: &Env,
        purchase_token: Address,
        collateral_token: Address,
        term_days: u32,
    ) -> Result<(), Error> {
        set_paused(e, purchase_token, collateral_token, term_days, false)
    }

    /// Adds a calendar of auction times for a market. Admin only.
    #[only_admin]
    pub fn add_schedule(e: &Env, schedule: Schedule) -> Result<u32, Error> {
        storage::get_market(
            e,
            &schedule.purchase_token,
            &schedule.collateral_token,
            schedule.term_days,
        )
        .ok_or(Error::MarketNotFound)?;
        let first = schedule.first;
        let shaped = first.commit_start < first.commit_end && first.commit_end < first.reveal_end;
        let bounded = (1..=MAX_SLOTS).contains(&schedule.slots)
            && schedule.every > 0
            && schedule.open_ahead <= schedule.every;
        let within = horizon(&schedule).is_some_and(|span| span <= MAX_HORIZON)
            && schedule
                .slots
                .checked_sub(1)
                .and_then(|last| slot_window(&schedule, last))
                .is_some();
        if !shaped || !bounded || !within {
            return Err(Error::InvalidCalendar);
        }
        let schedule_id = storage::take_schedule_id(e).ok_or(Error::Arithmetic)?;
        storage::set_calendar(
            e,
            schedule_id,
            &Calendar {
                schedule: schedule.clone(),
                ended: false,
            },
        );
        storage::extend_instance(e);
        ScheduleAdded {
            schedule_id,
            schedule,
        }
        .publish(e);
        Ok(schedule_id)
    }

    /// Ends a calendar; auctions it already opened run on. Admin or guardian.
    pub fn end_schedule(e: &Env, schedule_id: u32, caller: Address) -> Result<(), Error> {
        ensure_admin_or_guardian(e, &caller);
        let mut calendar = Self::schedule(e, schedule_id)?;
        calendar.ended = true;
        storage::set_calendar(e, schedule_id, &calendar);
        ScheduleEnded { schedule_id }.publish(e);
        Ok(())
    }

    /// Opens a calendar's auction on its date with the market's current terms. Anyone may call.
    #[when_not_paused]
    pub fn open_scheduled(e: &Env, schedule_id: u32, slot: u32) -> Result<u32, Error> {
        let calendar = Self::schedule(e, schedule_id)?;
        if calendar.ended {
            return Err(Error::ScheduleEnded);
        }
        let schedule = &calendar.schedule;
        if slot >= schedule.slots {
            return Err(Error::SlotOutOfRange);
        }
        if storage::get_opened(e, schedule_id, slot).is_some() {
            return Err(Error::SlotOpened);
        }
        let market = storage::get_market(
            e,
            &schedule.purchase_token,
            &schedule.collateral_token,
            schedule.term_days,
        )
        .ok_or(Error::MarketNotFound)?;
        if market.paused {
            return Err(Error::MarketPaused);
        }
        let window = slot_window(schedule, slot).ok_or(Error::Arithmetic)?;
        let now = e.ledger().timestamp();
        if now < window.commit_start.saturating_sub(schedule.open_ahead) {
            return Err(Error::SlotNotDue);
        }
        if now >= window.commit_start {
            return Err(Error::SlotMissed);
        }
        let config = config_of(e, market.terms, window)?;
        read_price(
            e,
            &config.oracle,
            &config.collateral_token,
            &config.purchase_token,
        )
        .ok_or(Error::OracleFailed)?;
        let auction_id = create(e, config, Origin::Slot(schedule_id, slot))?;
        storage::set_opened(e, schedule_id, slot, auction_id);
        ScheduledAuctionOpened {
            schedule_id,
            slot,
            auction_id,
        }
        .publish(e);
        Ok(auction_id)
    }

    /// Returns a market's terms and whether it is paused.
    pub fn market(
        e: &Env,
        purchase_token: Address,
        collateral_token: Address,
        term_days: u32,
    ) -> Result<Market, Error> {
        storage::get_market(e, &purchase_token, &collateral_token, term_days)
            .ok_or(Error::MarketNotFound)
    }

    /// Returns a calendar and whether it has ended.
    pub fn schedule(e: &Env, schedule_id: u32) -> Result<Calendar, Error> {
        storage::get_calendar(e, schedule_id).ok_or(Error::ScheduleNotFound)
    }

    /// Returns the auction a calendar's slot opened, if it has opened.
    pub fn opened(e: &Env, schedule_id: u32, slot: u32) -> Option<u32> {
        storage::get_opened(e, schedule_id, slot)
    }

    /// Returns the price guard every auction reads.
    pub fn oracle(e: &Env) -> Result<Address, Error> {
        storage::get_oracle(e).ok_or(Error::OracleFailed)
    }

    /// Locks USDC and a sealed minimum rate for a lender.
    #[when_not_paused]
    pub fn commit_offer(
        e: &Env,
        auction_id: u32,
        lender: Address,
        amount: i128,
        commitment: BytesN<32>,
        sealed: Option<Bytes>,
    ) -> Result<OrderKey, Error> {
        lender.require_auth();
        let auction = open_for_commits(e, auction_id, amount, &sealed)?;
        let order = Order {
            owner: lender,
            side: Side::Offer,
            amount,
            collateral: 0,
            bond: bps_ceil(amount, auction.config.bond_bps)?,
            commitment,
            status: OrderStatus::Committed,
            rate_tick: 0,
            tick_offset: 0,
        };
        accept(e, auction_id, auction, order, sealed)
    }

    /// Locks collateral and a sealed maximum rate for a borrower.
    #[when_not_paused]
    pub fn commit_bid(
        e: &Env,
        auction_id: u32,
        borrower: Address,
        amount: i128,
        collateral: i128,
        commitment: BytesN<32>,
        sealed: Option<Bytes>,
    ) -> Result<OrderKey, Error> {
        borrower.require_auth();
        let auction = open_for_commits(e, auction_id, amount, &sealed)?;
        let config = &auction.config;
        let required = margin_requirement(
            amount,
            config.rate_cap_ticks,
            config.term_days,
            config.initial_margin_bps,
        )?;
        if value_of(e, &auction, collateral)? < required {
            return Err(Error::InsufficientCollateral);
        }
        let order = Order {
            owner: borrower,
            side: Side::Bid,
            amount,
            collateral,
            bond: bps_ceil(amount, config.bond_bps)?,
            commitment,
            status: OrderStatus::Committed,
            rate_tick: 0,
            tick_offset: 0,
        };
        accept(e, auction_id, auction, order, sealed)
    }

    /// Withdraws an order during the commit phase and returns everything. Owner only.
    pub fn cancel_commit(e: &Env, auction_id: u32, key: OrderKey) -> Result<(), Error> {
        let auction = Self::auction(e, auction_id)?;
        let order = Self::order(e, auction_id, key.clone())?;
        order.owner.require_auth();
        if phase_of(&auction, e.ledger().timestamp()) != Phase::Commit {
            return Err(Error::WrongPhase);
        }
        storage::remove_order(e, auction_id, &key);
        pay_out(e, &auction.config, &order, order.bond)?;
        CommitCancelled {
            auction_id,
            owner: order.owner,
            commitment: key.commitment.clone(),
        }
        .publish(e);
        Ok(())
    }

    /// Opens a sealed rate. Anyone holding the rate and salt may call. Never pausable.
    pub fn reveal(
        e: &Env,
        auction_id: u32,
        key: OrderKey,
        rate_tick: u32,
        salt: BytesN<32>,
    ) -> Result<OrderStatus, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, key.clone())?;
        if phase_of(&auction, e.ledger().timestamp()) != Phase::Reveal {
            return Err(Error::WrongPhase);
        }
        if order.status != OrderStatus::Committed {
            return Err(Error::WrongOrderStatus);
        }
        if rate_tick > auction.config.rate_cap_ticks {
            return Err(Error::RateAboveCap);
        }
        let scope = match auction.origin {
            Origin::Slot(schedule_id, slot) => Key::Slot(schedule_id, slot),
            Origin::Single => Key::Auction(auction_id),
        };
        let expected = commitment(e, scope, &order.owner, order.side, rate_tick, &salt);
        if expected != order.commitment {
            return Err(Error::CommitmentMismatch);
        }

        if order.side == Side::Bid && !covers_margin(e, &auction, &order, rate_tick)? {
            order.status = OrderStatus::Voided;
            storage::set_order(e, auction_id, &key, &order);
            Voided {
                auction_id,
                owner: order.owner,
                commitment: key.commitment.clone(),
            }
            .publish(e);
            return Ok(OrderStatus::Voided);
        }

        let mut tree = Tree::new(e, auction_id, order.side);
        order.tick_offset = revealed_at_tick(&tree, order.side, rate_tick)?;
        match order.side {
            Side::Offer => add_offer(&mut tree, rate_tick, order.amount)?,
            Side::Bid => add_bid(&mut tree, rate_tick, order.amount)?,
        }
        order.status = OrderStatus::Revealed;
        order.rate_tick = rate_tick;
        storage::set_order(e, auction_id, &key, &order);
        Revealed {
            auction_id,
            owner: order.owner,
            commitment: key.commitment.clone(),
            side: order.side,
            rate_tick,
            amount: order.amount,
        }
        .publish(e);
        Ok(OrderStatus::Revealed)
    }

    /// Finds the clearing rate once the reveal window has ended. Anyone may call, once.
    pub fn clear(e: &Env, auction_id: u32) -> Result<AuctionStatus, Error> {
        let mut auction = Self::auction(e, auction_id)?;
        if phase_of(&auction, e.ledger().timestamp()) != Phase::Clearable {
            return Err(Error::WrongPhase);
        }
        let offers = Tree::new(e, auction_id, Side::Offer);
        let bids = Tree::new(e, auction_id, Side::Bid);
        match clear(&offers, &bids, auction.config.min_funding)? {
            Outcome::Failed { matched } => {
                auction.status = AuctionStatus::Failed;
                AuctionFailed {
                    auction_id,
                    matched,
                }
                .publish(e);
            }
            Outcome::Cleared(clearing) => {
                auction.status = AuctionStatus::Cleared;
                let result = ClearingResult {
                    rate_tick: clearing.rate_tick,
                    matched: clearing.matched,
                    offer_tick: clearing.offers.tick,
                    offer_fill: clearing.offers.fill,
                    offer_total: clearing.offers.total,
                    bid_tick: clearing.bids.tick,
                    bid_fill: clearing.bids.fill,
                    bid_total: clearing.bids.total,
                };
                storage::set_result(e, auction_id, &result);
                open_series(e, auction_id, &auction, result.matched)?;
                AuctionCleared {
                    auction_id,
                    rate_tick: clearing.rate_tick,
                    matched: clearing.matched,
                }
                .publish(e);
            }
        }
        storage::set_auction(e, auction_id, &auction);
        Ok(auction.status)
    }

    /// Turns a matched order into a claim or a debt and returns the rest. Anyone may call. Never pausable.
    pub fn settle(e: &Env, auction_id: u32, key: OrderKey) -> Result<i128, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, key.clone())?;
        let result = storage::get_result(e, auction_id).ok_or(Error::WrongPhase)?;
        if order.status != OrderStatus::Revealed {
            return Err(Error::WrongOrderStatus);
        }
        let fill = filled_amount(&result, &order)?;
        order.status = OrderStatus::Settled;
        storage::set_order(e, auction_id, &key, &order);

        let config = &auction.config;
        let locker = locker(e)?;
        let (obligation, fee) = match order.side {
            Side::Offer => {
                let face = claim_face(fill, result.rate_tick, config.term_days)?;
                if face > 0 {
                    locker.mint_claim(&auction_id, &order.owner, &fill, &face);
                }
                let returned = add(deduct(order.amount, fill)?, order.bond)?;
                pay_or_hold(e, &config.purchase_token, &order.owner, returned)?;
                (face, 0)
            }
            Side::Bid if fill == 0 => {
                pay_out(e, config, &order, order.bond)?;
                (0, 0)
            }
            Side::Bid => {
                let debt = repurchase_price(fill, result.rate_tick, config.term_days)?;
                let fee = simple_interest(
                    fill,
                    config.servicing_fee_bps,
                    config.term_days,
                    Rounding::Up,
                )?
                .min(fill);
                let token = &config.purchase_token;
                storage::set_reserve(e, token, add(storage::get_reserve(e, token), fee)?);
                locker.open_obligation(&auction_id, &order.owner, &fill, &debt, &order.collateral);
                pay_or_hold(e, token, &order.owner, add(deduct(fill, fee)?, order.bond)?)?;
                (debt, fee)
            }
        };
        Settled {
            auction_id,
            owner: order.owner,
            commitment: key.commitment.clone(),
            side: order.side,
            fill,
            obligation,
            fee,
        }
        .publish(e);
        Ok(fill)
    }

    /// Returns an order that can no longer trade to its owner. Anyone may call. Never pausable.
    pub fn refund(e: &Env, auction_id: u32, key: OrderKey) -> Result<i128, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, key.clone())?;
        let bond_forfeited = match (auction.status, order.status) {
            (_, OrderStatus::Refunded) => return Err(Error::NotRefundable),
            (AuctionStatus::Failed | AuctionStatus::Cancelled, _) => 0,
            (_, OrderStatus::Voided) => 0,
            (AuctionStatus::Cleared, OrderStatus::Committed) => order.bond,
            _ => return Err(Error::NotRefundable),
        };
        order.status = OrderStatus::Refunded;
        storage::set_order(e, auction_id, &key, &order);
        if bond_forfeited > 0 {
            let token = &auction.config.purchase_token;
            storage::set_reserve(
                e,
                token,
                add(storage::get_reserve(e, token), bond_forfeited)?,
            );
        }
        pay_out(
            e,
            &auction.config,
            &order,
            deduct(order.bond, bond_forfeited)?,
        )?;
        Refunded {
            auction_id,
            owner: order.owner,
            commitment: key.commitment.clone(),
            bond_forfeited,
        }
        .publish(e);
        Ok(bond_forfeited)
    }

    /// Cancels an auction that has not cleared, making every order refundable. Guardian only.
    #[only_role(caller, "guardian")]
    pub fn cancel_auction(e: &Env, auction_id: u32, caller: Address) -> Result<(), Error> {
        let mut auction = Self::auction(e, auction_id)?;
        if auction.status != AuctionStatus::Open {
            return Err(Error::WrongPhase);
        }
        auction.status = AuctionStatus::Cancelled;
        storage::set_auction(e, auction_id, &auction);
        AuctionCancelled { auction_id }.publish(e);
        Ok(())
    }

    /// Collects a payment the owner could not receive when it was made. Owner only.
    pub fn withdraw_held(
        e: &Env,
        token: Address,
        owner: Address,
        to: Address,
    ) -> Result<i128, Error> {
        owner.require_auth();
        let amount = storage::get_held(e, &token, &owner);
        if amount == 0 {
            return Err(Error::NothingOwed);
        }
        storage::set_held(e, &token, &owner, 0);
        TokenClient::new(e, &token).transfer(&e.current_contract_address(), &to, &amount);
        HeldPaymentWithdrawn {
            token,
            owner,
            to,
            amount,
        }
        .publish(e);
        Ok(amount)
    }

    /// Returns a payment waiting for an owner who could not receive it.
    pub fn held(e: &Env, token: Address, owner: Address) -> i128 {
        storage::get_held(e, &token, &owner)
    }

    /// Returns the forfeited bonds and servicing fees held for a token.
    pub fn reserve(e: &Env, token: Address) -> i128 {
        storage::get_reserve(e, &token)
    }

    /// Sends reserve funds to a treasury address. Admin only.
    #[only_admin]
    pub fn withdraw_reserve(
        e: &Env,
        token: Address,
        to: Address,
        amount: i128,
    ) -> Result<(), Error> {
        let reserve = storage::get_reserve(e, &token);
        if amount <= 0 || amount > reserve {
            return Err(Error::InsufficientReserve);
        }
        storage::set_reserve(e, &token, deduct(reserve, amount)?);
        TokenClient::new(e, &token).transfer(&e.current_contract_address(), &to, &amount);
        ReserveWithdrawn { token, to, amount }.publish(e);
        Ok(())
    }

    /// Returns how much of an order was matched in a cleared auction.
    pub fn filled(e: &Env, auction_id: u32, key: OrderKey) -> Result<i128, Error> {
        let order = Self::order(e, auction_id, key)?;
        let result = storage::get_result(e, auction_id).ok_or(Error::WrongPhase)?;
        filled_amount(&result, &order)
    }

    /// Returns the clearing result, if the auction cleared.
    pub fn result(e: &Env, auction_id: u32) -> Option<ClearingResult> {
        storage::get_result(e, auction_id)
    }

    /// Returns the total revealed on one side of an auction.
    pub fn revealed_total(e: &Env, auction_id: u32, side: Side) -> i128 {
        total(&Tree::new(e, auction_id, side))
    }

    /// Returns the amount revealed on one side at one rate tick.
    pub fn revealed_at(
        e: &Env,
        auction_id: u32,
        side: Side,
        rate_tick: u32,
    ) -> Result<i128, Error> {
        if rate_tick > MAX_TICK {
            return Err(Error::RateAboveCap);
        }
        revealed_at_tick(&Tree::new(e, auction_id, side), side, rate_tick)
    }

    /// Returns the timelock ciphertext stored with an order until its reveal window ends.
    pub fn sealed(e: &Env, auction_id: u32, key: OrderKey) -> Option<Bytes> {
        storage::get_sealed(e, auction_id, &key)
    }

    /// Returns the locker, once set.
    pub fn locker(e: &Env) -> Option<Address> {
        storage::get_locker(e)
    }

    /// Returns an order.
    pub fn order(e: &Env, auction_id: u32, key: OrderKey) -> Result<Order, Error> {
        storage::get_order(e, auction_id, &key).ok_or(Error::OrderNotFound)
    }

    /// Returns an auction's parameters and state.
    pub fn auction(e: &Env, auction_id: u32) -> Result<Auction, Error> {
        storage::get_auction(e, auction_id).ok_or(Error::AuctionNotFound)
    }

    /// Returns the phase an auction is in at the current ledger time.
    pub fn phase(e: &Env, auction_id: u32) -> Result<Phase, Error> {
        let auction = Self::auction(e, auction_id)?;
        Ok(phase_of(&auction, e.ledger().timestamp()))
    }
}

#[contractimpl]
impl AuctionView for AuctionContract {
    fn observation(e: Env, auction_id: u32) -> Option<Observation> {
        let auction = storage::get_auction(&e, auction_id)?;
        let result = storage::get_result(&e, auction_id)?;
        Some(Observation {
            purchase_token: auction.config.purchase_token,
            collateral_token: auction.config.collateral_token,
            term_days: auction.config.term_days,
            reveal_end: auction.config.reveal_end,
            rate_tick: result.rate_tick,
            matched: result.matched,
        })
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for AuctionContract {}

#[contractimpl]
impl Pausable for AuctionContract {
    fn paused(e: &Env) -> bool {
        pausable::paused(e)
    }

    #[only_role(caller, "guardian")]
    fn pause(e: &Env, caller: Address) {
        pausable::pause(e);
    }

    #[only_role(caller, "guardian")]
    fn unpause(e: &Env, caller: Address) {
        pausable::unpause(e);
    }
}

fn validate(e: &Env, config: &AuctionConfig) -> Result<(), Error> {
    let scheduled = config.commit_start < config.commit_end
        && config.commit_end < config.reveal_end
        && config.commit_end > e.ledger().timestamp();
    if !scheduled || window_end(config).is_none() {
        return Err(Error::InvalidSchedule);
    }
    validate_terms(&Terms {
        purchase_token: config.purchase_token.clone(),
        collateral_token: config.collateral_token.clone(),
        term_days: config.term_days,
        rate_cap_ticks: config.rate_cap_ticks,
        min_funding: config.min_funding,
        min_order: config.min_order,
        bond_bps: config.bond_bps,
        initial_margin_bps: config.initial_margin_bps,
        maintenance_margin_bps: config.maintenance_margin_bps,
        servicing_fee_bps: config.servicing_fee_bps,
        repurchase_window: config.repurchase_window,
        liquidation: config.liquidation.clone(),
    })
}

fn validate_terms(terms: &Terms) -> Result<(), Error> {
    if terms.rate_cap_ticks > MAX_TICK {
        return Err(Error::InvalidRateCap);
    }
    if terms.term_days == 0 {
        return Err(Error::InvalidTerm);
    }
    if terms.min_order <= 0 || terms.min_funding < 0 {
        return Err(Error::InvalidLimits);
    }
    if terms.bond_bps > BPS {
        return Err(Error::InvalidBond);
    }
    let maintenance = terms.maintenance_margin_bps;
    if maintenance < BPS || maintenance > terms.initial_margin_bps {
        return Err(Error::InvalidMargin);
    }
    if terms.servicing_fee_bps > BPS {
        return Err(Error::InvalidFee);
    }
    if !valid_liquidation(&terms.liquidation) {
        return Err(Error::InvalidLiquidation);
    }
    if terms.purchase_token == terms.collateral_token {
        return Err(Error::SameToken);
    }
    Ok(())
}

fn config_of(e: &Env, terms: Terms, window: Window) -> Result<AuctionConfig, Error> {
    Ok(AuctionConfig {
        purchase_token: terms.purchase_token,
        collateral_token: terms.collateral_token,
        oracle: storage::get_oracle(e).ok_or(Error::OracleFailed)?,
        term_days: terms.term_days,
        commit_start: window.commit_start,
        commit_end: window.commit_end,
        reveal_end: window.reveal_end,
        rate_cap_ticks: terms.rate_cap_ticks,
        min_funding: terms.min_funding,
        min_order: terms.min_order,
        bond_bps: terms.bond_bps,
        initial_margin_bps: terms.initial_margin_bps,
        maintenance_margin_bps: terms.maintenance_margin_bps,
        servicing_fee_bps: terms.servicing_fee_bps,
        repurchase_window: terms.repurchase_window,
        liquidation: terms.liquidation,
    })
}

fn create(e: &Env, config: AuctionConfig, origin: Origin) -> Result<u32, Error> {
    if storage::get_locker(e).is_none() {
        return Err(Error::LockerNotSet);
    }
    validate(e, &config)?;
    claim_role(e, &config.purchase_token, Side::Offer)?;
    claim_role(e, &config.collateral_token, Side::Bid)?;
    let auction = Auction {
        purchase_decimals: TokenClient::new(e, &config.purchase_token).decimals(),
        collateral_decimals: TokenClient::new(e, &config.collateral_token).decimals(),
        config: config.clone(),
        origin,
        status: AuctionStatus::Open,
    };
    let auction_id = storage::take_auction_id(e).ok_or(Error::Arithmetic)?;
    storage::set_auction(e, auction_id, &auction);
    storage::extend_instance(e);
    AuctionCreated { auction_id, config }.publish(e);
    Ok(auction_id)
}

fn slot_window(schedule: &Schedule, slot: u32) -> Option<Window> {
    let shift = schedule.every.checked_mul(u64::from(slot))?;
    Some(Window {
        commit_start: schedule.first.commit_start.checked_add(shift)?,
        commit_end: schedule.first.commit_end.checked_add(shift)?,
        reveal_end: schedule.first.reveal_end.checked_add(shift)?,
    })
}

fn horizon(schedule: &Schedule) -> Option<u64> {
    let length = schedule
        .first
        .reveal_end
        .checked_sub(schedule.first.commit_start)?;
    schedule
        .every
        .checked_mul(u64::from(schedule.slots.checked_sub(1)?))?
        .checked_add(length)
}

fn ensure_admin_or_guardian(e: &Env, caller: &Address) {
    caller.require_auth();
    if access_control::get_admin(e).as_ref() != Some(caller) {
        access_control::ensure_role(e, &Symbol::new(e, GUARDIAN), caller);
    }
}

fn set_paused(
    e: &Env,
    purchase_token: Address,
    collateral_token: Address,
    term_days: u32,
    paused: bool,
) -> Result<(), Error> {
    let mut market = storage::get_market(e, &purchase_token, &collateral_token, term_days)
        .ok_or(Error::MarketNotFound)?;
    market.paused = paused;
    storage::set_market(e, &market);
    MarketPaused {
        purchase_token,
        collateral_token,
        term_days,
        paused,
    }
    .publish(e);
    Ok(())
}

// The last bound makes sure a sale can fall below the guarded price before it restarts.
fn valid_liquidation(rules: &LiquidationParams) -> bool {
    let (one, buf, cusp) = (
        u64::from(BPS),
        u64::from(rules.buf_bps),
        u64::from(rules.cusp_bps),
    );
    rules.buf_bps >= BPS
        && rules.cut_bps > 0
        && rules.cut_bps < BPS
        && rules.step > 0
        && rules.tail >= rules.step
        && rules.cusp_bps > 0
        && rules.cusp_bps < BPS
        && rules.penalty_bps <= BPS
        && rules.starter_share_bps <= BPS
        && rules.dust > 0
        && rules.cap > 0
        && buf * cusp < one * one
}

fn maturity(config: &AuctionConfig) -> Option<u64> {
    config
        .reveal_end
        .checked_add(u64::from(config.term_days).checked_mul(DAY)?)
}

fn window_end(config: &AuctionConfig) -> Option<u64> {
    maturity(config)?.checked_add(config.repurchase_window)
}

fn open_series(e: &Env, auction_id: u32, auction: &Auction, principal: i128) -> Result<(), Error> {
    let config = &auction.config;
    let params = SeriesParams {
        purchase_token: config.purchase_token.clone(),
        collateral_token: config.collateral_token.clone(),
        oracle: config.oracle.clone(),
        purchase_decimals: auction.purchase_decimals,
        collateral_decimals: auction.collateral_decimals,
        maturity: maturity(config).ok_or(Error::Arithmetic)?,
        window_end: window_end(config).ok_or(Error::Arithmetic)?,
        initial_margin_bps: config.initial_margin_bps,
        maintenance_margin_bps: config.maintenance_margin_bps,
        principal,
        liquidation: config.liquidation.clone(),
    };
    locker(e)?.open_series(&auction_id, &params);
    Ok(())
}

fn locker(e: &Env) -> Result<LockerClient<'_>, Error> {
    let address = storage::get_locker(e).ok_or(Error::LockerNotSet)?;
    Ok(LockerClient::new(e, &address))
}

// A token is either lent or pledged, so lenders' cash can never hide missing collateral.
fn claim_role(e: &Env, token: &Address, role: Side) -> Result<(), Error> {
    match storage::get_role(e, token) {
        Some(taken) if taken != role => Err(Error::TokenRoleTaken),
        _ => {
            storage::set_role(e, token, role);
            Ok(())
        }
    }
}

fn revealed_at_tick(tree: &Tree, side: Side, rate_tick: u32) -> Result<i128, Error> {
    let index = match side {
        Side::Offer => rate_tick + 1,
        Side::Bid => rate_tick + 2,
    };
    let upto = prefix_sum(tree, index).map_err(ClearingError::from)?;
    let below = prefix_sum(tree, index - 1).map_err(ClearingError::from)?;
    upto.checked_sub(below).ok_or(Error::Arithmetic)
}

pub(crate) fn phase_of(auction: &Auction, now: u64) -> Phase {
    match auction.status {
        AuctionStatus::Cleared => Phase::Cleared,
        AuctionStatus::Failed => Phase::Failed,
        AuctionStatus::Cancelled => Phase::Cancelled,
        AuctionStatus::Open if now < auction.config.commit_start => Phase::Pending,
        AuctionStatus::Open if now < auction.config.commit_end => Phase::Commit,
        AuctionStatus::Open if now < auction.config.reveal_end => Phase::Reveal,
        AuctionStatus::Open => Phase::Clearable,
    }
}

impl From<MathError> for Error {
    fn from(_: MathError) -> Self {
        Error::Arithmetic
    }
}

impl From<ClearingError> for Error {
    fn from(_: ClearingError) -> Self {
        Error::Arithmetic
    }
}

pub(crate) fn filled_amount(result: &ClearingResult, order: &Order) -> Result<i128, Error> {
    if !matches!(order.status, OrderStatus::Revealed | OrderStatus::Settled) {
        return Ok(0);
    }
    let clearing = Clearing {
        rate_tick: result.rate_tick,
        matched: result.matched,
        offers: Marginal {
            tick: result.offer_tick,
            fill: result.offer_fill,
            total: result.offer_total,
        },
        bids: Marginal {
            tick: result.bid_tick,
            fill: result.bid_fill,
            total: result.bid_total,
        },
    };
    Ok(match order.side {
        Side::Offer => offer_fill(&clearing, order.rate_tick, order.tick_offset, order.amount)?,
        Side::Bid => bid_fill(&clearing, order.rate_tick, order.tick_offset, order.amount)?,
    })
}

// A bid stays in only if what is left of its collateral covers initial margin at its rate, now.
fn covers_margin(e: &Env, auction: &Auction, order: &Order, rate_tick: u32) -> Result<bool, Error> {
    let config = &auction.config;
    let collateral = locker(e)?.backed(&config.collateral_token, &order.collateral);
    let required = margin_requirement(
        order.amount,
        rate_tick,
        config.term_days,
        config.initial_margin_bps,
    );
    Ok(match (value_of(e, auction, collateral), required) {
        (Ok(value), Ok(required)) => value >= required,
        _ => false,
    })
}

fn open_for_commits(
    e: &Env,
    auction_id: u32,
    amount: i128,
    sealed: &Option<Bytes>,
) -> Result<Auction, Error> {
    if sealed
        .as_ref()
        .is_some_and(|bytes| bytes.len() > MAX_SEALED)
    {
        return Err(Error::SealedTooLong);
    }
    let auction = storage::get_auction(e, auction_id).ok_or(Error::AuctionNotFound)?;
    if phase_of(&auction, e.ledger().timestamp()) != Phase::Commit {
        return Err(Error::WrongPhase);
    }
    if amount < auction.config.min_order {
        return Err(Error::AmountTooSmall);
    }
    Ok(auction)
}

fn accept(
    e: &Env,
    auction_id: u32,
    auction: Auction,
    order: Order,
    sealed: Option<Bytes>,
) -> Result<OrderKey, Error> {
    let key = OrderKey {
        owner: order.owner.clone(),
        commitment: order.commitment.clone(),
    };
    if storage::has_order(e, auction_id, &key) {
        return Err(Error::DuplicateOrder);
    }
    storage::set_order(e, auction_id, &key, &order);
    if let Some(bytes) = &sealed {
        storage::set_sealed(e, auction_id, &key, bytes, auction.config.reveal_end);
    }
    storage::extend_instance(e);

    let contract = e.current_contract_address();
    let purchase = TokenClient::new(e, &auction.config.purchase_token);
    match order.side {
        Side::Offer => {
            let cash = order
                .amount
                .checked_add(order.bond)
                .ok_or(Error::Arithmetic)?;
            purchase.transfer(&order.owner, &contract, &cash);
        }
        Side::Bid => {
            let token = &auction.config.collateral_token;
            locker(e)?.lock_collateral(token, &order.owner, &order.collateral);
            if order.bond > 0 {
                purchase.transfer(&order.owner, &contract, &order.bond);
            }
        }
    }
    Committed {
        auction_id,
        owner: order.owner,
        commitment: key.commitment.clone(),
        side: order.side,
        amount: order.amount,
        collateral: order.collateral,
        bond: order.bond,
        sealed,
    }
    .publish(e);
    Ok(key)
}

fn pay_out(
    e: &Env,
    config: &AuctionConfig,
    order: &Order,
    bond_returned: i128,
) -> Result<(), Error> {
    let cash = match order.side {
        Side::Offer => add(order.amount, bond_returned)?,
        Side::Bid => bond_returned,
    };
    pay_or_hold(e, &config.purchase_token, &order.owner, cash)?;
    if order.side == Side::Bid {
        locker(e)?.release_collateral(&config.collateral_token, &order.owner, &order.collateral);
    }
    Ok(())
}

// One account that cannot receive a token must not stop an auction from settling.
fn pay_or_hold(e: &Env, token: &Address, to: &Address, amount: i128) -> Result<(), Error> {
    if amount > 0 && !try_pay(e, token, to, amount) {
        storage::set_held(e, token, to, add(storage::get_held(e, token, to), amount)?);
        PaymentHeld {
            token: token.clone(),
            owner: to.clone(),
            amount,
        }
        .publish(e);
    }
    Ok(())
}

fn value_of(e: &Env, auction: &Auction, collateral: i128) -> Result<i128, Error> {
    let config = &auction.config;
    let price = read_price(
        e,
        &config.oracle,
        &config.collateral_token,
        &config.purchase_token,
    )
    .ok_or(Error::OracleFailed)?;
    Ok(collateral_value(
        collateral,
        price.value,
        price.decimals,
        auction.collateral_decimals,
        auction.purchase_decimals,
    )?)
}

fn add(a: i128, b: i128) -> Result<i128, Error> {
    a.checked_add(b).ok_or(Error::Arithmetic)
}

fn deduct(from: i128, amount: i128) -> Result<i128, Error> {
    if amount < 0 || amount > from {
        return Err(Error::Arithmetic);
    }
    Ok(from - amount)
}
