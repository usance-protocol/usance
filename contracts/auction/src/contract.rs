use soroban_sdk::{contract, contractimpl, token::TokenClient, Address, BytesN, Env, Symbol, Vec};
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
    commitment::commitment,
    errors::Error,
    events::{
        AuctionCancelled, AuctionCleared, AuctionCreated, AuctionFailed, CommitCancelled,
        Committed, HeldPaymentWithdrawn, LockerSet, PaymentHeld, Refunded, ReserveWithdrawn,
        Revealed, Settled, Voided,
    },
    storage::{self, Tree},
    types::{
        Auction, AuctionConfig, AuctionStatus, ClearingResult, Order, OrderStatus, Phase, Side,
    },
};

const BPS: u32 = 10_000;
const GUARDIAN: &str = "guardian";
const DAY: u64 = 86_400;

#[contract]
pub struct AuctionContract;

#[contractimpl]
impl AuctionContract {
    pub fn __constructor(e: &Env, admin: Address, guardian: Address) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, GUARDIAN), &admin);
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

    /// Opens a new auction with fixed parameters. Admin only.
    #[only_admin]
    #[when_not_paused]
    pub fn create_auction(e: &Env, config: AuctionConfig) -> Result<u32, Error> {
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
            next_order_id: 0,
            status: AuctionStatus::Open,
        };
        let auction_id = storage::take_auction_id(e).ok_or(Error::Arithmetic)?;
        storage::set_auction(e, auction_id, &auction);
        storage::extend_instance(e);
        AuctionCreated { auction_id, config }.publish(e);
        Ok(auction_id)
    }

    /// Locks USDC and a sealed minimum rate for a lender.
    #[when_not_paused]
    pub fn commit_offer(
        e: &Env,
        auction_id: u32,
        lender: Address,
        amount: i128,
        commitment: BytesN<32>,
    ) -> Result<u32, Error> {
        lender.require_auth();
        let auction = open_for_commits(e, auction_id, amount)?;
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
        accept(e, auction_id, auction, order)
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
    ) -> Result<u32, Error> {
        borrower.require_auth();
        let auction = open_for_commits(e, auction_id, amount)?;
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
        accept(e, auction_id, auction, order)
    }

    /// Withdraws an order during the commit phase and returns everything. Owner only.
    pub fn cancel_commit(e: &Env, auction_id: u32, order_id: u32) -> Result<(), Error> {
        let auction = Self::auction(e, auction_id)?;
        let order = Self::order(e, auction_id, order_id)?;
        order.owner.require_auth();
        if phase_of(&auction, e.ledger().timestamp()) != Phase::Commit {
            return Err(Error::WrongPhase);
        }
        storage::remove_order(e, auction_id, order_id);
        pay_out(e, &auction.config, &order, order.bond)?;
        CommitCancelled {
            auction_id,
            owner: order.owner,
            order_id,
        }
        .publish(e);
        Ok(())
    }

    /// Opens a sealed rate. Anyone holding the rate and salt may call. Never pausable.
    pub fn reveal(
        e: &Env,
        auction_id: u32,
        order_id: u32,
        rate_tick: u32,
        salt: BytesN<32>,
    ) -> Result<OrderStatus, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, order_id)?;
        if phase_of(&auction, e.ledger().timestamp()) != Phase::Reveal {
            return Err(Error::WrongPhase);
        }
        if order.status != OrderStatus::Committed {
            return Err(Error::WrongOrderStatus);
        }
        if rate_tick > auction.config.rate_cap_ticks {
            return Err(Error::RateAboveCap);
        }
        let expected = commitment(e, auction_id, &order.owner, order.side, rate_tick, &salt);
        if expected != order.commitment {
            return Err(Error::CommitmentMismatch);
        }

        if order.side == Side::Bid && !covers_margin(e, &auction, &order, rate_tick)? {
            order.status = OrderStatus::Voided;
            storage::set_order(e, auction_id, order_id, &order);
            Voided {
                auction_id,
                owner: order.owner,
                order_id,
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
        storage::set_order(e, auction_id, order_id, &order);
        Revealed {
            auction_id,
            owner: order.owner,
            order_id,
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
    pub fn settle(e: &Env, auction_id: u32, order_id: u32) -> Result<i128, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, order_id)?;
        let result = storage::get_result(e, auction_id).ok_or(Error::WrongPhase)?;
        if order.status != OrderStatus::Revealed {
            return Err(Error::WrongOrderStatus);
        }
        let fill = filled_amount(&result, &order)?;
        order.status = OrderStatus::Settled;
        storage::set_order(e, auction_id, order_id, &order);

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
            order_id,
            side: order.side,
            fill,
            obligation,
            fee,
        }
        .publish(e);
        Ok(fill)
    }

    /// Returns an order that can no longer trade to its owner. Anyone may call. Never pausable.
    pub fn refund(e: &Env, auction_id: u32, order_id: u32) -> Result<i128, Error> {
        let auction = Self::auction(e, auction_id)?;
        let mut order = Self::order(e, auction_id, order_id)?;
        let bond_forfeited = match (auction.status, order.status) {
            (_, OrderStatus::Refunded) => return Err(Error::NotRefundable),
            (AuctionStatus::Failed | AuctionStatus::Cancelled, _) => 0,
            (_, OrderStatus::Voided) => 0,
            (AuctionStatus::Cleared, OrderStatus::Committed) => order.bond,
            _ => return Err(Error::NotRefundable),
        };
        order.status = OrderStatus::Refunded;
        storage::set_order(e, auction_id, order_id, &order);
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
            order_id,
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
    pub fn filled(e: &Env, auction_id: u32, order_id: u32) -> Result<i128, Error> {
        let order = Self::order(e, auction_id, order_id)?;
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

    /// Returns the locker, once set.
    pub fn locker(e: &Env) -> Option<Address> {
        storage::get_locker(e)
    }

    /// Returns an order.
    pub fn order(e: &Env, auction_id: u32, order_id: u32) -> Result<Order, Error> {
        storage::get_order(e, auction_id, order_id).ok_or(Error::OrderNotFound)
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
    if config.rate_cap_ticks > MAX_TICK {
        return Err(Error::InvalidRateCap);
    }
    if config.term_days == 0 {
        return Err(Error::InvalidTerm);
    }
    if config.min_order <= 0 || config.min_funding < 0 {
        return Err(Error::InvalidLimits);
    }
    if config.bond_bps > BPS {
        return Err(Error::InvalidBond);
    }
    let maintenance = config.maintenance_margin_bps;
    if maintenance < BPS || maintenance > config.initial_margin_bps {
        return Err(Error::InvalidMargin);
    }
    if config.servicing_fee_bps > BPS {
        return Err(Error::InvalidFee);
    }
    if !valid_liquidation(&config.liquidation) {
        return Err(Error::InvalidLiquidation);
    }
    if config.purchase_token == config.collateral_token {
        return Err(Error::SameToken);
    }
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

fn open_for_commits(e: &Env, auction_id: u32, amount: i128) -> Result<Auction, Error> {
    let auction = storage::get_auction(e, auction_id).ok_or(Error::AuctionNotFound)?;
    if phase_of(&auction, e.ledger().timestamp()) != Phase::Commit {
        return Err(Error::WrongPhase);
    }
    if amount < auction.config.min_order {
        return Err(Error::AmountTooSmall);
    }
    Ok(auction)
}

fn accept(e: &Env, auction_id: u32, mut auction: Auction, order: Order) -> Result<u32, Error> {
    let order_id = auction.next_order_id;
    auction.next_order_id = order_id.checked_add(1).ok_or(Error::Arithmetic)?;
    storage::set_auction(e, auction_id, &auction);
    storage::set_order(e, auction_id, order_id, &order);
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
        order_id,
        side: order.side,
        amount: order.amount,
        collateral: order.collateral,
        bond: order.bond,
    }
    .publish(e);
    Ok(order_id)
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
