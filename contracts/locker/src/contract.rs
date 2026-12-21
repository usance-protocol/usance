use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, BytesN, ContractExecutable, Env, String,
    Symbol, Vec,
};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_macros::{only_admin, only_role};
use usance_interfaces::{
    claim::ClaimTokenClient,
    locker::{Locker, SeriesParams},
    oracle::{read_price, Price},
    token::try_pay,
};
use usance_math::{bps_ceil, collateral_value, mul_div_floor, pro_rata, MathError};

use crate::{
    backing::Backing,
    errors::Error,
    events::{
        ClaimMinted, CollateralAdded, CollateralWithdrawn, HeldPaymentWithdrawn, ObligationOpened,
        PaymentHeld, Redeemed, Repaid, ReserveWithdrawn, SaleBreakerSet, SaleClosed, SaleRestarted,
        SaleStarted, SaleTaken, SeriesOpened,
    },
    sale::{price_at, purchase},
    storage,
    types::{Health, Obligation, Purchase, Sale, SalePrice, Series},
};

const BPS: i128 = 10_000;
const NO_STARTS: u32 = 1;
const NO_RESTARTS: u32 = 2;
const NO_PURCHASES: u32 = 3;

#[contract]
pub struct LockerContract;

#[contractimpl]
impl LockerContract {
    pub fn __constructor(
        e: &Env,
        admin: Address,
        guardian: Address,
        auction: Address,
        claim_wasm: BytesN<32>,
    ) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, "guardian"), &admin);
        storage::save_links(e, &auction, &claim_wasm);
    }

    /// Pays down a borrower's debt until the repurchase window ends. Returns collateral at zero.
    pub fn repay(
        e: &Env,
        series_id: u32,
        borrower: Address,
        payer: Address,
        amount: i128,
    ) -> Result<i128, Error> {
        payer.require_auth();
        let mut series = Self::series(e, series_id)?;
        let mut obligation = Self::obligation(e, series_id, borrower.clone())?;
        if e.ledger().timestamp() >= series.params.window_end {
            return Err(Error::WindowClosed);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if amount > obligation.debt {
            return Err(Error::RepayAboveDebt);
        }
        obligation.debt = deduct(obligation.debt, amount)?;
        series.debt = deduct(series.debt, amount)?;
        series.collected = add(series.collected, amount)?;
        storage::set_series(e, series_id, &series);

        let released = if obligation.debt == 0 {
            storage::remove_obligation(e, series_id, &borrower);
            obligation.collateral
        } else {
            storage::set_obligation(e, series_id, &borrower, &obligation);
            0
        };
        let locker = e.current_contract_address();
        TokenClient::new(e, &series.params.purchase_token).transfer(&payer, &locker, &amount);
        let collateral_returned =
            return_collateral(e, &series.params.collateral_token, &borrower, released)?;
        Repaid {
            series_id,
            borrower,
            payer,
            amount,
            debt_left: obligation.debt,
            collateral_returned,
        }
        .publish(e);
        Ok(obligation.debt)
    }

    /// Adds collateral to a borrower's open debt. Anyone may pay it in.
    pub fn add_collateral(
        e: &Env,
        series_id: u32,
        borrower: Address,
        from: Address,
        amount: i128,
    ) -> Result<(), Error> {
        from.require_auth();
        let series = Self::series(e, series_id)?;
        let mut obligation = Self::obligation(e, series_id, borrower.clone())?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        obligation.collateral = obligation
            .collateral
            .checked_add(amount)
            .ok_or(Error::Arithmetic)?;
        storage::set_obligation(e, series_id, &borrower, &obligation);
        take_collateral(e, &series.params.collateral_token, &from, amount)?;
        CollateralAdded {
            series_id,
            borrower,
            from,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Takes out collateral above the initial margin until the window ends. Borrower only.
    pub fn withdraw_collateral(
        e: &Env,
        series_id: u32,
        borrower: Address,
        amount: i128,
    ) -> Result<(), Error> {
        borrower.require_auth();
        let series = Self::series(e, series_id)?;
        let mut obligation = Self::obligation(e, series_id, borrower.clone())?;
        if e.ledger().timestamp() >= series.params.window_end {
            return Err(Error::WindowClosed);
        }
        if amount <= 0 || amount > obligation.collateral {
            return Err(Error::InvalidAmount);
        }
        obligation.collateral = deduct(obligation.collateral, amount)?;
        let required = bps_ceil(obligation.debt, series.params.initial_margin_bps)?;
        let price = guarded_price(e, &series.params)?;
        if value_at(&price, &series.params, obligation.collateral)? < required {
            return Err(Error::InsufficientCollateral);
        }
        let token = &series.params.collateral_token;
        let backing = backing_of(e, token);
        if backing.is_short() {
            return Err(Error::CollateralShort);
        }
        storage::set_recorded(e, token, deduct(backing.recorded, amount)?);
        storage::set_obligation(e, series_id, &borrower, &obligation);
        TokenClient::new(e, token).transfer(&e.current_contract_address(), &borrower, &amount);
        CollateralWithdrawn {
            series_id,
            borrower,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Sells a borrower's collateral when margin fails or the window ends unpaid. Anyone may call.
    pub fn start_liquidation(
        e: &Env,
        series_id: u32,
        borrower: Address,
        starter: Address,
    ) -> Result<u32, Error> {
        let mut series = Self::series(e, series_id)?;
        let obligation = Self::obligation(e, series_id, borrower.clone())?;
        if storage::breaker(e) >= NO_STARTS {
            return Err(Error::SalesStopped);
        }
        let backing = backing_of(e, &series.params.collateral_token);
        let collateral = backing.tokens(obligation.collateral)?;
        // Nothing is worth nothing at any price, so a dead token's feed cannot block its loans.
        let price = if collateral == 0 {
            Price {
                value: 0,
                decimals: 0,
            }
        } else {
            guarded_price(e, &series.params)?
        };
        let rules = &series.params.liquidation;
        let now = e.ledger().timestamp();
        if now < series.params.window_end {
            let required = bps_ceil(obligation.debt, series.params.maintenance_margin_bps)?;
            if value_at(&price, &series.params, collateral)? >= required {
                return Err(Error::Healthy);
            }
        }
        let penalty = bps_ceil(obligation.debt, rules.penalty_bps)?;
        let target = obligation
            .debt
            .checked_add(penalty)
            .ok_or(Error::Arithmetic)?;
        let on_sale = series
            .on_sale
            .checked_add(target)
            .ok_or(Error::Arithmetic)?;
        // A single loan above the cap must still be sellable.
        if series.open_sales > 0 && on_sale > rules.cap {
            return Err(Error::SaleCapReached);
        }
        let sale = Sale {
            borrower: borrower.clone(),
            starter: starter.clone(),
            debt: obligation.debt,
            target,
            starter_share: mul_div_floor(penalty, i128::from(rules.starter_share_bps), BPS)?,
            lot: obligation.collateral,
            top: mul_div_floor(price.value, i128::from(rules.buf_bps), BPS)?,
            price_decimals: price.decimals,
            started: now,
        };
        let sale_id = series.next_sale_id;
        series.next_sale_id = sale_id.checked_add(1).ok_or(Error::Arithmetic)?;
        series.open_sales = series.open_sales.checked_add(1).ok_or(Error::Arithmetic)?;
        series.on_sale = on_sale;
        series.debt = deduct(series.debt, obligation.debt)?;
        storage::set_series(e, series_id, &series);
        storage::set_sale(e, series_id, sale_id, &sale);
        storage::remove_obligation(e, series_id, &borrower);
        SaleStarted {
            series_id,
            borrower,
            sale_id,
            starter,
            debt: sale.debt,
            target,
            lot: sale.lot,
            top: sale.top,
        }
        .publish(e);
        Ok(sale_id)
    }

    /// Starts a sale's price again from a fresh guarded price once it has run out. Anyone may call.
    pub fn restart_liquidation(e: &Env, series_id: u32, sale_id: u32) -> Result<(), Error> {
        let series = Self::series(e, series_id)?;
        let mut sale = Self::sale(e, series_id, sale_id)?;
        if storage::breaker(e) >= NO_RESTARTS {
            return Err(Error::SalesStopped);
        }
        let rules = &series.params.liquidation;
        let now = e.ledger().timestamp();
        if !price_at(&sale, rules, now)?.needs_restart {
            return Err(Error::RestartNotNeeded);
        }
        let price = guarded_price(e, &series.params)?;
        sale.top = mul_div_floor(price.value, i128::from(rules.buf_bps), BPS)?;
        sale.price_decimals = price.decimals;
        sale.started = now;
        storage::set_sale(e, series_id, sale_id, &sale);
        SaleRestarted {
            series_id,
            sale_id,
            top: sale.top,
        }
        .publish(e);
        Ok(())
    }

    /// Buys up to `max_amount` of a sale's collateral at its current price, if at most `max_price`.
    pub fn take(
        e: &Env,
        series_id: u32,
        sale_id: u32,
        buyer: Address,
        max_amount: i128,
        max_price: i128,
    ) -> Result<Purchase, Error> {
        buyer.require_auth();
        let mut series = Self::series(e, series_id)?;
        let mut sale = Self::sale(e, series_id, sale_id)?;
        if storage::breaker(e) >= NO_PURCHASES {
            return Err(Error::SalesStopped);
        }
        let price = price_at(&sale, &series.params.liquidation, e.ledger().timestamp())?;
        if price.needs_restart {
            return Err(Error::RestartNeeded);
        }
        if price.value > max_price {
            return Err(Error::PriceTooHigh);
        }
        let collateral = series.params.collateral_token.clone();
        let backing = backing_of(e, &collateral);
        let lot = backing.tokens(sale.lot)?;
        let bought = purchase(&sale, &series.params, lot, price.value, max_amount)?;
        let units = if bought.collateral == lot {
            sale.lot
        } else {
            backing.units(bought.collateral)?.min(sale.lot)
        };

        let to_lenders = bought.paid.min(sale.debt);
        let to_starter = deduct(bought.paid, to_lenders)?.min(sale.starter_share);
        let to_reserve = deduct(deduct(bought.paid, to_lenders)?, to_starter)?;
        sale.debt = deduct(sale.debt, to_lenders)?;
        sale.starter_share = deduct(sale.starter_share, to_starter)?;
        sale.target = deduct(sale.target, bought.paid)?;
        sale.lot = deduct(sale.lot, units)?;
        series.collected = add(series.collected, to_lenders)?;
        series.on_sale = deduct(series.on_sale, bought.paid)?;

        let cash = series.params.purchase_token.clone();
        let closed = sale.target == 0 || sale.lot == 0;
        if closed {
            series.on_sale = deduct(series.on_sale, sale.target)?;
            series.open_sales = series.open_sales.checked_sub(1).ok_or(Error::Arithmetic)?;
            storage::remove_sale(e, series_id, sale_id);
        } else {
            storage::set_sale(e, series_id, sale_id, &sale);
        }
        storage::set_series(e, series_id, &series);
        storage::set_recorded(e, &collateral, deduct(backing.recorded, units)?);
        if to_reserve > 0 {
            storage::set_reserve(e, &cash, add(storage::get_reserve(e, &cash), to_reserve)?);
        }

        let locker = e.current_contract_address();
        TokenClient::new(e, &cash).transfer(&buyer, &locker, &bought.paid);
        TokenClient::new(e, &collateral).transfer(&locker, &buyer, &bought.collateral);
        pay_or_hold(e, &cash, &sale.starter, to_starter)?;
        SaleTaken {
            series_id,
            buyer,
            sale_id,
            collateral: bought.collateral,
            paid: bought.paid,
            target_left: sale.target,
            lot_left: sale.lot,
        }
        .publish(e);
        if closed {
            let surplus = return_collateral(e, &collateral, &sale.borrower, sale.lot)?;
            SaleClosed {
                series_id,
                borrower: sale.borrower,
                sale_id,
                surplus,
                shortfall: sale.debt,
            }
            .publish(e);
        }
        Ok(bought)
    }

    /// Closes a sale whose collateral the issuer has taken back in full. Anyone may call.
    pub fn write_off(e: &Env, series_id: u32, sale_id: u32) -> Result<(), Error> {
        let mut series = Self::series(e, series_id)?;
        let sale = Self::sale(e, series_id, sale_id)?;
        if storage::breaker(e) >= NO_PURCHASES {
            return Err(Error::SalesStopped);
        }
        let token = &series.params.collateral_token;
        let backing = backing_of(e, token);
        if backing.tokens(sale.lot)? > 0 {
            return Err(Error::CollateralLeft);
        }
        storage::set_recorded(e, token, deduct(backing.recorded, sale.lot)?);
        series.on_sale = deduct(series.on_sale, sale.target)?;
        series.open_sales = series.open_sales.checked_sub(1).ok_or(Error::Arithmetic)?;
        storage::set_series(e, series_id, &series);
        storage::remove_sale(e, series_id, sale_id);
        SaleClosed {
            series_id,
            borrower: sale.borrower,
            sale_id,
            surplus: 0,
            shortfall: sale.debt,
        }
        .publish(e);
        Ok(())
    }

    /// Stops sales: 0 nothing, 1 starts, 2 also restarts, 3 also purchases. Guardian only.
    #[only_role(caller, "guardian")]
    pub fn set_sale_breaker(e: &Env, level: u32, caller: Address) -> Result<(), Error> {
        if level > NO_PURCHASES {
            return Err(Error::InvalidLevel);
        }
        storage::set_breaker(e, level);
        SaleBreakerSet { level }.publish(e);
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
        let units = storage::get_held(e, &token, &owner);
        let backing = backing_of(e, &token);
        let amount = backing.tokens(units)?;
        if amount == 0 {
            return Err(Error::NothingOwed);
        }
        storage::set_held(e, &token, &owner, 0);
        if backing.recorded > 0 {
            storage::set_recorded(e, &token, deduct(backing.recorded, units)?);
        }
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

    /// Sends liquidation penalties to a treasury address. Admin only.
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

    /// Burns claim tokens for USDC after the window: at par, or every holder's equal share of a shortfall.
    pub fn redeem(e: &Env, series_id: u32, holder: Address, amount: i128) -> Result<i128, Error> {
        holder.require_auth();
        let mut series = Self::series(e, series_id)?;
        if e.ledger().timestamp() < series.params.window_end {
            return Err(Error::WindowOpen);
        }
        series.claims = ClaimTokenClient::new(e, &series.claim_token).total_supply();
        if amount <= 0 || amount > series.claims {
            return Err(Error::InvalidAmount);
        }
        let paid = redemption_value(&mut series, amount)?;
        series.claims = deduct(series.claims, amount)?;
        series.collected = deduct(series.collected, paid)?;
        storage::set_series(e, series_id, &series);
        TokenClient::new(e, &series.claim_token).burn(&holder, &amount);
        if paid > 0 {
            TokenClient::new(e, &series.params.purchase_token).transfer(
                &e.current_contract_address(),
                &holder,
                &paid,
            );
        }
        Redeemed {
            series_id,
            holder,
            amount,
            paid,
        }
        .publish(e);
        Ok(paid)
    }

    /// Returns a borrower's collateral value and the maintenance margin it must cover.
    pub fn health(e: &Env, series_id: u32, borrower: Address) -> Result<Health, Error> {
        let series = Self::series(e, series_id)?;
        let obligation = Self::obligation(e, series_id, borrower)?;
        let price = guarded_price(e, &series.params)?;
        let backing = backing_of(e, &series.params.collateral_token);
        let collateral = backing.tokens(obligation.collateral)?;
        Ok(Health {
            collateral_value: value_at(&price, &series.params, collateral)?,
            maintenance_required: bps_ceil(obligation.debt, series.params.maintenance_margin_bps)?,
        })
    }

    /// Returns a series and its totals.
    pub fn series(e: &Env, series_id: u32) -> Result<Series, Error> {
        storage::get_series(e, series_id).ok_or(Error::SeriesNotFound)
    }

    /// Returns what a borrower owes and has locked in a series.
    pub fn obligation(e: &Env, series_id: u32, borrower: Address) -> Result<Obligation, Error> {
        storage::get_obligation(e, series_id, &borrower).ok_or(Error::ObligationNotFound)
    }

    /// Returns an open sale.
    pub fn sale(e: &Env, series_id: u32, sale_id: u32) -> Result<Sale, Error> {
        storage::get_sale(e, series_id, sale_id).ok_or(Error::SaleNotFound)
    }

    /// Returns a sale's price now and whether it must be restarted.
    pub fn sale_price(e: &Env, series_id: u32, sale_id: u32) -> Result<SalePrice, Error> {
        let series = Self::series(e, series_id)?;
        let sale = Self::sale(e, series_id, sale_id)?;
        price_at(&sale, &series.params.liquidation, e.ledger().timestamp())
    }

    /// Returns the collateral recorded in a token and what the locker holds of it.
    pub fn backing(e: &Env, token: Address) -> Backing {
        backing_of(e, &token)
    }

    /// Returns the sale breaker level.
    pub fn sale_breaker(e: &Env) -> u32 {
        storage::breaker(e)
    }

    /// Returns a payment waiting for an owner who could not receive it.
    pub fn held(e: &Env, token: Address, owner: Address) -> i128 {
        storage::get_held(e, &token, &owner)
    }

    /// Returns the liquidation penalties held for a token.
    pub fn reserve(e: &Env, token: Address) -> i128 {
        storage::get_reserve(e, &token)
    }
}

#[contractimpl]
impl Locker for LockerContract {
    fn lock_collateral(e: Env, token: Address, from: Address, amount: i128) {
        storage::auction(&e).require_auth();
        if let Err(error) = take_collateral(&e, &token, &from, amount) {
            soroban_sdk::panic_with_error!(&e, error);
        }
    }

    fn release_collateral(e: Env, token: Address, to: Address, amount: i128) {
        storage::auction(&e).require_auth();
        if let Err(error) = return_collateral(&e, &token, &to, amount) {
            soroban_sdk::panic_with_error!(&e, error);
        }
    }

    fn backed(e: Env, token: Address, amount: i128) -> i128 {
        match backing_of(&e, &token).tokens(amount) {
            Ok(tokens) => tokens,
            Err(error) => soroban_sdk::panic_with_error!(&e, Error::from(error)),
        }
    }

    fn auction(e: Env) -> Address {
        storage::auction(&e)
    }

    fn open_series(e: Env, series_id: u32, params: SeriesParams) -> Address {
        storage::auction(&e).require_auth();
        if storage::get_series(&e, series_id).is_some() {
            soroban_sdk::panic_with_error!(&e, Error::SeriesExists);
        }
        let mut salt = [0_u8; 32];
        salt[28..].copy_from_slice(&series_id.to_be_bytes());
        let claim_token = e
            .deployer()
            .with_current_contract(BytesN::from_array(&e, &salt))
            .deploy_contract(
                ContractExecutable::Wasm(storage::claim_wasm(&e)),
                (
                    e.current_contract_address(),
                    params.purchase_decimals,
                    numbered(&e, b"Usance claim, series ", series_id),
                    numbered(&e, b"USC", series_id),
                ),
            );
        let series = Series {
            params: params.clone(),
            claim_token: claim_token.clone(),
            lent: 0,
            borrowed: 0,
            debt: 0,
            collected: 0,
            claims: 0,
            on_sale: 0,
            open_sales: 0,
            next_sale_id: 0,
            recovered_cash: 0,
            recovered_claims: 0,
        };
        storage::set_series(&e, series_id, &series);
        storage::extend_instance(&e);
        SeriesOpened {
            series_id,
            claim_token: claim_token.clone(),
            params,
        }
        .publish(&e);
        claim_token
    }

    fn open_obligation(
        e: Env,
        series_id: u32,
        borrower: Address,
        principal: i128,
        debt: i128,
        collateral: i128,
    ) {
        storage::auction(&e).require_auth();
        let result = (|| {
            let mut series = Self::series(&e, series_id)?;
            if principal <= 0 || debt <= 0 || collateral < 0 {
                return Err(Error::InvalidAmount);
            }
            let mut obligation =
                storage::get_obligation(&e, series_id, &borrower).unwrap_or(Obligation {
                    debt: 0,
                    collateral: 0,
                });
            obligation.debt = obligation.debt.checked_add(debt).ok_or(Error::Arithmetic)?;
            obligation.collateral = obligation
                .collateral
                .checked_add(collateral)
                .ok_or(Error::Arithmetic)?;
            series.debt = series.debt.checked_add(debt).ok_or(Error::Arithmetic)?;
            series.borrowed = series
                .borrowed
                .checked_add(principal)
                .ok_or(Error::Arithmetic)?;
            storage::set_obligation(&e, series_id, &borrower, &obligation);
            storage::set_series(&e, series_id, &series);
            Ok(())
        })();
        if let Err(error) = result {
            soroban_sdk::panic_with_error!(&e, error);
        }
        ObligationOpened {
            series_id,
            borrower,
            debt,
            collateral,
        }
        .publish(&e);
    }

    fn mint_claim(e: Env, series_id: u32, to: Address, principal: i128, face: i128) {
        storage::auction(&e).require_auth();
        let result = (|| {
            let mut series = Self::series(&e, series_id)?;
            if principal <= 0 || face <= 0 {
                return Err(Error::InvalidAmount);
            }
            series.claims = series.claims.checked_add(face).ok_or(Error::Arithmetic)?;
            series.lent = series
                .lent
                .checked_add(principal)
                .ok_or(Error::Arithmetic)?;
            storage::set_series(&e, series_id, &series);
            Ok(series.claim_token)
        })();
        match result {
            Ok(claim_token) => ClaimTokenClient::new(&e, &claim_token).mint(&to, &face),
            Err(error) => soroban_sdk::panic_with_error!(&e, error),
        }
        ClaimMinted {
            series_id,
            to,
            face,
        }
        .publish(&e);
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for LockerContract {}

impl From<MathError> for Error {
    fn from(_: MathError) -> Self {
        Error::Arithmetic
    }
}

fn guarded_price(e: &Env, params: &SeriesParams) -> Result<Price, Error> {
    read_price(
        e,
        &params.oracle,
        &params.collateral_token,
        &params.purchase_token,
    )
    .ok_or(Error::OracleFailed)
}

fn value_at(price: &Price, params: &SeriesParams, collateral: i128) -> Result<i128, Error> {
    Ok(collateral_value(
        collateral,
        price.value,
        price.decimals,
        params.collateral_decimals,
        params.purchase_decimals,
    )?)
}

// Term's rule: par when enough was collected, else one ratio fixed once every debt is resolved.
fn redemption_value(series: &mut Series, amount: i128) -> Result<i128, Error> {
    let principal = series.params.principal;
    if series.lent != principal || series.borrowed != principal {
        return Err(Error::SeriesNotResolved);
    }
    if series.recovered_claims == 0 {
        if series.collected >= series.claims {
            return Ok(amount);
        }
        if series.debt > 0 || series.open_sales > 0 {
            return Err(Error::SeriesNotResolved);
        }
        series.recovered_cash = series.collected;
        series.recovered_claims = series.claims;
    }
    Ok(pro_rata(
        amount,
        series.recovered_cash,
        series.recovered_claims,
    )?)
}

fn backing_of(e: &Env, token: &Address) -> Backing {
    Backing {
        recorded: storage::get_recorded(e, token),
        balance: TokenClient::new(e, token).balance(&e.current_contract_address()),
    }
}

// Refuses a token that is already short, and one that delivers less than was sent.
fn take_collateral(e: &Env, token: &Address, from: &Address, amount: i128) -> Result<(), Error> {
    if amount <= 0 {
        return Err(Error::InvalidAmount);
    }
    let recorded = storage::get_recorded(e, token)
        .checked_add(amount)
        .ok_or(Error::Arithmetic)?;
    storage::set_recorded(e, token, recorded);
    TokenClient::new(e, token).transfer(from, e.current_contract_address(), &amount);
    if backing_of(e, token).is_short() {
        return Err(Error::CollateralShort);
    }
    Ok(())
}

// Pays what `units` are worth now. Units that cannot be paid stay recorded for their owner.
fn return_collateral(e: &Env, token: &Address, to: &Address, units: i128) -> Result<i128, Error> {
    if units == 0 {
        return Ok(0);
    }
    let backing = backing_of(e, token);
    let tokens = backing.tokens(units)?;
    if tokens > 0 && try_pay(e, token, to, tokens) {
        storage::set_recorded(e, token, deduct(backing.recorded, units)?);
        return Ok(tokens);
    }
    hold(e, token, to, units)?;
    Ok(0)
}

fn pay_or_hold(e: &Env, token: &Address, to: &Address, amount: i128) -> Result<(), Error> {
    if amount > 0 && !try_pay(e, token, to, amount) {
        hold(e, token, to, amount)?;
    }
    Ok(())
}

fn hold(e: &Env, token: &Address, owner: &Address, amount: i128) -> Result<(), Error> {
    storage::set_held(
        e,
        token,
        owner,
        add(storage::get_held(e, token, owner), amount)?,
    );
    PaymentHeld {
        token: token.clone(),
        owner: owner.clone(),
        amount,
    }
    .publish(e);
    Ok(())
}

fn numbered(e: &Env, prefix: &[u8], number: u32) -> String {
    let mut text = [0_u8; 40];
    text[..prefix.len()].copy_from_slice(prefix);
    let mut digits = [0_u8; 10];
    let mut start = digits.len();
    let mut rest = number;
    loop {
        start -= 1;
        digits[start] = b'0' + (rest % 10) as u8;
        rest /= 10;
        if rest == 0 {
            break;
        }
    }
    let length = prefix.len() + digits.len() - start;
    text[prefix.len()..length].copy_from_slice(&digits[start..]);
    String::from_bytes(e, &text[..length])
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
