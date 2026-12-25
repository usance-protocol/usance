use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractimpl, panic_with_error,
    token::TokenClient,
    vec, Address, Bytes, BytesN, Env, IntoVal, Symbol, Vec,
};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_contract_utils::pausable::{self as pausable, Pausable};
use stellar_macros::{only_admin, only_role, when_not_paused};
use usance_interfaces::{
    auction::{AuctionClient, AuctionStatus, OrderKey, OrderStatus, Phase, Side},
    blend::BlendPoolClient,
    locker::SeriesClient,
};
use usance_math::{bps_ceil, claim_face, mul_div_floor};

use crate::{
    blend,
    errors::Error,
    events::{
        BlndPaid, CapSet, ClaimsTaken, Collected, Deposited, EmissionsClaimed, OfferCommitted,
        OfferQueued, QueueCancelled, Redeemed, Withdrawn,
    },
    storage,
    types::{Account, Position, Queued, VaultConfig, VaultSetup},
};

const GUARDIAN: &str = "guardian";
const INDEX_SCALE: i128 = 1_000_000_000_000_000_000;
const MAX_QUEUED: u32 = 26;
const MAX_ORDERS: u32 = 26;
const MAX_OPEN: u32 = 32;
const MAX_SEALED: u32 = 1_024;

#[contract]
pub struct LendVault;

#[contractimpl]
impl LendVault {
    pub fn __constructor(e: &Env, admin: Address, guardian: Address, setup: VaultSetup) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, GUARDIAN), &admin);
        let Some(locker) = AuctionClient::new(e, &setup.auction).locker() else {
            panic_with_error!(e, Error::LockerNotSet);
        };
        let reserve = BlendPoolClient::new(e, &setup.pool).get_reserve(&setup.asset);
        storage::set_config(
            e,
            &VaultConfig {
                auction: setup.auction,
                locker,
                pool: setup.pool,
                asset: setup.asset,
                blnd: setup.blnd,
                reserve_index: reserve.config.index,
            },
        );
        storage::set_cap(e, setup.cap);
    }

    /// Supplies USDC to Blend and records the b-tokens minted to the lender.
    #[when_not_paused]
    pub fn deposit(e: &Env, lender: Address, amount: i128) -> Result<i128, Error> {
        lender.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let config = storage::config(e);
        let held = blend::to_asset(e, &config, storage::shares(e))?;
        if add(held, amount)? > storage::cap(e) {
            return Err(Error::CapReached);
        }
        TokenClient::new(e, &config.asset).transfer(&lender, e.current_contract_address(), &amount);
        let minted = credit(e, &config, &lender, amount)?;
        Deposited {
            lender,
            amount,
            b_tokens: minted,
        }
        .publish(e);
        Ok(minted)
    }

    /// Burns the lender's b-tokens through Blend and pays the USDC to `to`. Never pausable.
    pub fn withdraw(e: &Env, lender: Address, b_tokens: i128, to: Address) -> Result<i128, Error> {
        lender.require_auth();
        refuse_self(e, &to)?;
        let config = storage::config(e);
        let mut account = settled(e, &config, &lender)?;
        if b_tokens <= 0 || b_tokens > account.b_tokens {
            return Err(Error::InsufficientBalance);
        }
        let amount = blend::to_asset(e, &config, b_tokens)?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let burnt = blend::withdraw(e, &config, amount, &to)?;
        debit(e, &lender, &mut account, burnt)?;
        Withdrawn {
            lender,
            to,
            amount,
            b_tokens: burnt,
        }
        .publish(e);
        Ok(amount)
    }

    /// Leaves a sealed offer for a calendar slot, committed from the lender's balance when it opens.
    #[when_not_paused]
    pub fn queue_offer(
        e: &Env,
        lender: Address,
        schedule_id: u32,
        slot: u32,
        amount: i128,
        commitment: BytesN<32>,
        sealed: Option<Bytes>,
    ) -> Result<(), Error> {
        lender.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if sealed
            .as_ref()
            .is_some_and(|bytes| bytes.len() > MAX_SEALED)
        {
            return Err(Error::SealedTooLong);
        }
        if storage::queued(e, &lender, schedule_id, slot).is_some() {
            return Err(Error::AlreadyQueued);
        }
        if storage::reserved(e, &commitment) {
            return Err(Error::CommitmentTaken);
        }
        let mut account = storage::account(e, &lender);
        if account.queued >= MAX_QUEUED {
            return Err(Error::TooManyQueued);
        }
        account.queued = step(account.queued, 1)?;
        storage::set_account(e, &lender, &account);
        storage::reserve(e, &commitment, &lender);
        storage::set_queued(
            e,
            &lender,
            schedule_id,
            slot,
            &Queued {
                amount,
                commitment,
                sealed,
            },
        );
        OfferQueued {
            lender,
            schedule_id,
            slot,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Removes a queued offer that has not been committed. Never pausable.
    pub fn cancel_queued(
        e: &Env,
        lender: Address,
        schedule_id: u32,
        slot: u32,
    ) -> Result<(), Error> {
        lender.require_auth();
        let queued = storage::queued(e, &lender, schedule_id, slot).ok_or(Error::NotQueued)?;
        storage::release(e, &queued.commitment);
        storage::remove_queued(e, &lender, schedule_id, slot);
        let mut account = storage::account(e, &lender);
        account.queued = less(account.queued)?;
        storage::set_account(e, &lender, &account);
        QueueCancelled {
            lender,
            schedule_id,
            slot,
        }
        .publish(e);
        Ok(())
    }

    /// Commits a queued offer to its opened slot from the lender's Blend balance. Anyone may call.
    #[when_not_paused]
    pub fn commit_queued(
        e: &Env,
        lender: Address,
        schedule_id: u32,
        slot: u32,
    ) -> Result<BytesN<32>, Error> {
        let queued = storage::queued(e, &lender, schedule_id, slot).ok_or(Error::NotQueued)?;
        let config = storage::config(e);
        let market = AuctionClient::new(e, &config.auction);
        let auction_id = market
            .opened(&schedule_id, &slot)
            .ok_or(Error::SlotNotOpen)?;
        let auction = market.auction(&auction_id);
        if auction.config.purchase_token != config.asset {
            return Err(Error::WrongMarket);
        }
        if market.phase(&auction_id) != Phase::Commit {
            return Err(Error::WrongPhase);
        }
        let mut account = settled(e, &config, &lender)?;
        if account.orders >= MAX_ORDERS || step(account.orders, account.series)? >= MAX_OPEN {
            return Err(Error::TooManyOpen);
        }
        let bond =
            bps_ceil(queued.amount, auction.config.bond_bps).map_err(|_| Error::Arithmetic)?;
        let cash = add(queued.amount, bond)?;
        let vault = e.current_contract_address();
        let burnt = blend::withdraw(e, &config, cash, &vault)?;
        debit(e, &lender, &mut account, burnt)?;
        account = storage::account(e, &lender);
        account.queued = less(account.queued)?;
        account.orders = step(account.orders, 1)?;
        storage::set_account(e, &lender, &account);
        storage::remove_queued(e, &lender, schedule_id, slot);
        authorize_transfer(e, &config.asset, &config.auction, cash);
        let key = market.commit_offer(
            &auction_id,
            &vault,
            &queued.amount,
            &queued.commitment,
            &queued.sealed,
        );
        storage::keep_reserved(e, &key.commitment);
        storage::set_position(
            e,
            auction_id,
            &key.commitment,
            &Position {
                lender: lender.clone(),
                amount: queued.amount,
                bond,
            },
        );
        OfferCommitted {
            lender,
            schedule_id,
            slot,
            auction_id,
            commitment: key.commitment.clone(),
            amount: queued.amount,
            bond,
            b_tokens: burnt,
        }
        .publish(e);
        Ok(key.commitment)
    }

    /// Withdraws a committed offer during the commit window and puts the cash back in Blend. Never pausable.
    pub fn cancel_committed(
        e: &Env,
        lender: Address,
        auction_id: u32,
        commitment: BytesN<32>,
    ) -> Result<i128, Error> {
        lender.require_auth();
        let position =
            storage::position(e, auction_id, &commitment).ok_or(Error::PositionNotFound)?;
        if position.lender != lender {
            return Err(Error::NotOwner);
        }
        let config = storage::config(e);
        let key = own_order(e, &commitment);
        AuctionClient::new(e, &config.auction).cancel_commit(&auction_id, &key);
        let cash = add(position.amount, position.bond)?;
        close(e, &config, &position, auction_id, &commitment, cash, 0)
    }

    /// Books a settled or refunded order for its lender: cash back to Blend, claims on record. Anyone may call. Never pausable.
    pub fn collect(e: &Env, auction_id: u32, commitment: BytesN<32>) -> Result<i128, Error> {
        let position =
            storage::position(e, auction_id, &commitment).ok_or(Error::PositionNotFound)?;
        let key = own_order(e, &commitment);
        let config = storage::config(e);
        let market = AuctionClient::new(e, &config.auction);
        let auction = market.auction(&auction_id);
        let mut order = market.order(&auction_id, &key);
        if order.side != Side::Offer {
            return Err(Error::WrongMarket);
        }
        match (auction.status, order.status) {
            (AuctionStatus::Open, OrderStatus::Committed | OrderStatus::Revealed) => {
                return Err(Error::NotFinal)
            }
            (AuctionStatus::Cleared, OrderStatus::Revealed) => {
                market.settle(&auction_id, &key);
            }
            (_, OrderStatus::Committed | OrderStatus::Revealed | OrderStatus::Voided) => {
                market.refund(&auction_id, &key);
            }
            _ => {}
        }
        order = market.order(&auction_id, &key);
        let (cash, face) = match order.status {
            OrderStatus::Settled => {
                let fill = market.filled(&auction_id, &key);
                let result = market.result(&auction_id).ok_or(Error::NotFinal)?;
                let face = claim_face(fill, result.rate_tick, auction.config.term_days)
                    .map_err(|_| Error::Arithmetic)?;
                let returned = add(
                    position.amount.checked_sub(fill).ok_or(Error::Arithmetic)?,
                    position.bond,
                )?;
                (returned, face)
            }
            OrderStatus::Refunded => {
                let forfeited = if auction.status == AuctionStatus::Cleared {
                    position.bond
                } else {
                    0
                };
                let returned = add(position.amount, position.bond)?
                    .checked_sub(forfeited)
                    .ok_or(Error::Arithmetic)?;
                (returned, 0)
            }
            _ => return Err(Error::NotFinal),
        };
        let vault = e.current_contract_address();
        if market.held(&config.asset, &vault) > 0 {
            market.withdraw_held(&config.asset, &vault, &vault);
        }
        close(e, &config, &position, auction_id, &commitment, cash, face)
    }

    /// Redeems a lender's matured claims through the locker and puts the USDC back in Blend. Anyone may call. Never pausable.
    pub fn redeem_matured(e: &Env, lender: Address, series_id: u32) -> Result<i128, Error> {
        let claims = storage::claims(e, &lender, series_id);
        if claims <= 0 {
            return Err(Error::NoClaims);
        }
        let config = storage::config(e);
        let locker = SeriesClient::new(e, &config.locker);
        let claim_token = locker.series(&series_id).claim_token;
        let vault = e.current_contract_address();
        e.authorize_as_current_contract(vec![
            e,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: claim_token,
                    fn_name: Symbol::new(e, "burn"),
                    args: (vault.clone(), claims).into_val(e),
                },
                sub_invocations: vec![e],
            }),
        ]);
        let paid = locker.redeem(&series_id, &vault, &claims);
        storage::set_claims(e, &lender, series_id, 0);
        let mut account = storage::account(e, &lender);
        account.series = less(account.series)?;
        storage::set_account(e, &lender, &account);
        let minted = if paid > 0 {
            credit(e, &config, &lender, paid)?
        } else {
            0
        };
        Redeemed {
            lender,
            series_id,
            claims,
            paid,
            b_tokens: minted,
        }
        .publish(e);
        Ok(paid)
    }

    /// Sends the lender's claim tokens for a series to `to`, to hold or trade. Never pausable.
    pub fn take_claims(
        e: &Env,
        lender: Address,
        series_id: u32,
        to: Address,
    ) -> Result<i128, Error> {
        lender.require_auth();
        refuse_self(e, &to)?;
        let claims = storage::claims(e, &lender, series_id);
        if claims <= 0 {
            return Err(Error::NoClaims);
        }
        let config = storage::config(e);
        let claim_token = SeriesClient::new(e, &config.locker)
            .series(&series_id)
            .claim_token;
        storage::set_claims(e, &lender, series_id, 0);
        let mut account = storage::account(e, &lender);
        account.series = less(account.series)?;
        storage::set_account(e, &lender, &account);
        TokenClient::new(e, &claim_token).transfer(&e.current_contract_address(), &to, &claims);
        ClaimsTaken {
            lender,
            series_id,
            to,
            claims,
        }
        .publish(e);
        Ok(claims)
    }

    /// Claims the vault's BLND from Blend and spreads it over lenders' b-tokens. Anyone may call.
    pub fn claim_emissions(e: &Env) -> i128 {
        accrue(e, &storage::config(e))
    }

    /// Pays the lender the BLND earned on their b-tokens. Never pausable.
    pub fn claim_blnd(e: &Env, lender: Address, to: Address) -> Result<i128, Error> {
        lender.require_auth();
        refuse_self(e, &to)?;
        let config = storage::config(e);
        let mut account = settled(e, &config, &lender)?;
        let amount = account.blnd;
        if amount == 0 {
            return Err(Error::NothingOwed);
        }
        account.blnd = 0;
        storage::set_account(e, &lender, &account);
        storage::set_paid(e, add(storage::paid(e), amount)?);
        TokenClient::new(e, &config.blnd).transfer(&e.current_contract_address(), &to, &amount);
        BlndPaid { lender, to, amount }.publish(e);
        Ok(amount)
    }

    /// Sets the most USDC the vault will hold in Blend. Admin only; the admin is the timelock.
    #[only_admin]
    pub fn set_cap(e: &Env, cap: i128) -> Result<(), Error> {
        if cap < 0 {
            return Err(Error::InvalidAmount);
        }
        storage::set_cap(e, cap);
        CapSet { cap }.publish(e);
        Ok(())
    }

    /// Returns the vault's fixed addresses and Blend reserve.
    pub fn config(e: &Env) -> VaultConfig {
        storage::config(e)
    }

    /// Returns a lender's record.
    pub fn account(e: &Env, lender: Address) -> Account {
        storage::account(e, &lender)
    }

    /// Returns the USDC a lender's b-tokens are worth now, rounded down.
    pub fn value(e: &Env, lender: Address) -> Result<i128, Error> {
        blend::to_asset(
            e,
            &storage::config(e),
            storage::account(e, &lender).b_tokens,
        )
    }

    /// Returns a queued offer.
    pub fn queued(e: &Env, lender: Address, schedule_id: u32, slot: u32) -> Option<Queued> {
        storage::queued(e, &lender, schedule_id, slot)
    }

    /// Returns the lender behind an auction order the vault placed.
    pub fn position(e: &Env, auction_id: u32, commitment: BytesN<32>) -> Option<Position> {
        storage::position(e, auction_id, &commitment)
    }

    /// Returns the claim tokens the vault holds for a lender in one series.
    pub fn claims(e: &Env, lender: Address, series_id: u32) -> i128 {
        storage::claims(e, &lender, series_id)
    }

    /// Returns the b-tokens recorded for all lenders.
    pub fn shares(e: &Env) -> i128 {
        storage::shares(e)
    }

    /// Returns the cap on USDC held in Blend.
    pub fn cap(e: &Env) -> i128 {
        storage::cap(e)
    }

    /// Returns the BLND claimed from Blend and the BLND paid to lenders.
    pub fn emissions(e: &Env) -> (i128, i128) {
        (storage::claimed(e), storage::paid(e))
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for LendVault {}

#[contractimpl]
impl Pausable for LendVault {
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

// Rewards are best effort: a failed, mismatched or unrepresentable claim never stops an exit.
fn accrue(e: &Env, config: &VaultConfig) -> i128 {
    let blnd = TokenClient::new(e, &config.blnd);
    let before = blnd.balance(&e.current_contract_address());
    let Some(claimed) = blend::claim(e, config) else {
        return 0;
    };
    let received = blnd
        .balance(&e.current_contract_address())
        .checked_sub(before);
    if claimed <= 0 || received != Some(claimed) {
        return 0;
    }
    storage::set_claimed(e, storage::claimed(e).saturating_add(claimed));
    let pending = storage::unassigned(e).saturating_add(claimed);
    let shares = storage::shares(e);
    let spread = (shares > 0)
        .then(|| mul_div_floor(pending, INDEX_SCALE, shares).ok())
        .flatten()
        .and_then(|step| {
            let index = storage::index(e).checked_add(step)?;
            let spread = mul_div_floor(step, shares, INDEX_SCALE).ok()?;
            Some((index, spread))
        });
    match spread {
        Some((index, spread)) => {
            storage::set_unassigned(e, pending.saturating_sub(spread));
            storage::set_index(e, index);
            EmissionsClaimed {
                amount: claimed,
                index,
            }
            .publish(e);
        }
        None => storage::set_unassigned(e, pending),
    }
    claimed
}

// Every change to a lender's b-tokens settles their BLND first, at an index brought up to date.
fn settled(e: &Env, config: &VaultConfig, lender: &Address) -> Result<Account, Error> {
    accrue(e, config);
    let mut account = storage::account(e, lender);
    let index = storage::index(e);
    let delta = index.checked_sub(account.index).ok_or(Error::Arithmetic)?;
    let earned =
        mul_div_floor(account.b_tokens, delta, INDEX_SCALE).map_err(|_| Error::Arithmetic)?;
    account.blnd = add(account.blnd, earned)?;
    account.index = index;
    storage::set_account(e, lender, &account);
    Ok(account)
}

fn credit(e: &Env, config: &VaultConfig, lender: &Address, amount: i128) -> Result<i128, Error> {
    let mut account = settled(e, config, lender)?;
    let minted = blend::supply(e, config, amount)?;
    account.b_tokens = add(account.b_tokens, minted)?;
    storage::set_account(e, lender, &account);
    storage::set_shares(e, add(storage::shares(e), minted)?);
    Ok(minted)
}

fn debit(e: &Env, lender: &Address, account: &mut Account, burnt: i128) -> Result<(), Error> {
    if burnt <= 0 || burnt > account.b_tokens {
        return Err(Error::InsufficientBalance);
    }
    account.b_tokens = account
        .b_tokens
        .checked_sub(burnt)
        .ok_or(Error::Arithmetic)?;
    storage::set_account(e, lender, account);
    let shares = storage::shares(e)
        .checked_sub(burnt)
        .ok_or(Error::Arithmetic)?;
    storage::set_shares(e, shares);
    Ok(())
}

fn own_order(e: &Env, commitment: &BytesN<32>) -> OrderKey {
    OrderKey {
        owner: e.current_contract_address(),
        commitment: commitment.clone(),
    }
}

fn close(
    e: &Env,
    config: &VaultConfig,
    position: &Position,
    auction_id: u32,
    commitment: &BytesN<32>,
    cash: i128,
    claims: i128,
) -> Result<i128, Error> {
    storage::remove_position(e, auction_id, commitment);
    storage::release(e, commitment);
    let minted = if cash > 0 {
        credit(e, config, &position.lender, cash)?
    } else {
        0
    };
    let mut account = storage::account(e, &position.lender);
    account.orders = less(account.orders)?;
    if claims > 0 {
        let held = storage::claims(e, &position.lender, auction_id);
        if held == 0 {
            account.series = step(account.series, 1)?;
        }
        storage::set_claims(e, &position.lender, auction_id, add(held, claims)?);
    }
    storage::set_account(e, &position.lender, &account);
    Collected {
        lender: position.lender.clone(),
        auction_id,
        commitment: commitment.clone(),
        cash,
        b_tokens: minted,
        claims,
    }
    .publish(e);
    Ok(cash)
}

fn authorize_transfer(e: &Env, token: &Address, to: &Address, amount: i128) {
    e.authorize_as_current_contract(vec![
        e,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: token.clone(),
                fn_name: Symbol::new(e, "transfer"),
                args: (e.current_contract_address(), to.clone(), amount).into_val(e),
            },
            sub_invocations: vec![e],
        }),
    ]);
}

fn step(count: u32, by: u32) -> Result<u32, Error> {
    count.checked_add(by).ok_or(Error::Arithmetic)
}

fn less(count: u32) -> Result<u32, Error> {
    count.checked_sub(1).ok_or(Error::Arithmetic)
}

fn refuse_self(e: &Env, to: &Address) -> Result<(), Error> {
    if *to == e.current_contract_address() {
        return Err(Error::InvalidRecipient);
    }
    Ok(())
}

fn add(a: i128, b: i128) -> Result<i128, Error> {
    a.checked_add(b).ok_or(Error::Arithmetic)
}
