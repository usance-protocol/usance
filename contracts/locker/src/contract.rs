use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, BytesN, ContractExecutable, Env, String,
};
use usance_interfaces::{
    claim::ClaimTokenClient,
    locker::{Locker, SeriesParams},
    oracle::read_price,
};
use usance_math::{bps_ceil, collateral_value, MathError};

use crate::{
    errors::Error,
    events::{
        ClaimMinted, CollateralAdded, CollateralWithdrawn, ObligationOpened, Redeemed, Repaid,
        SeriesOpened,
    },
    storage,
    types::{Health, Obligation, Series},
};

#[contract]
pub struct LockerContract;

#[contractimpl]
impl LockerContract {
    pub fn __constructor(e: &Env, auction: Address, claim_wasm: BytesN<32>) {
        storage::init(e, &auction, &claim_wasm);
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
        obligation.debt -= amount;
        series.debt -= amount;
        series.collected += amount;
        storage::set_series(e, series_id, &series);

        let collateral_returned = if obligation.debt == 0 {
            storage::remove_obligation(e, series_id, &borrower);
            obligation.collateral
        } else {
            storage::set_obligation(e, series_id, &borrower, &obligation);
            0
        };
        let locker = e.current_contract_address();
        TokenClient::new(e, &series.params.purchase_token).transfer(&payer, &locker, &amount);
        if collateral_returned > 0 {
            TokenClient::new(e, &series.params.collateral_token).transfer(
                &locker,
                &borrower,
                &collateral_returned,
            );
        }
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
        TokenClient::new(e, &series.params.collateral_token).transfer(
            &from,
            e.current_contract_address(),
            &amount,
        );
        CollateralAdded {
            series_id,
            borrower,
            from,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Takes out collateral above the initial margin on the outstanding debt. Borrower only.
    pub fn withdraw_collateral(
        e: &Env,
        series_id: u32,
        borrower: Address,
        amount: i128,
    ) -> Result<(), Error> {
        borrower.require_auth();
        let series = Self::series(e, series_id)?;
        let mut obligation = Self::obligation(e, series_id, borrower.clone())?;
        if amount <= 0 || amount > obligation.collateral {
            return Err(Error::InvalidAmount);
        }
        obligation.collateral -= amount;
        let required = bps_ceil(obligation.debt, series.params.initial_margin_bps)?;
        if value_of(e, &series.params, obligation.collateral)? < required {
            return Err(Error::InsufficientCollateral);
        }
        storage::set_obligation(e, series_id, &borrower, &obligation);
        TokenClient::new(e, &series.params.collateral_token).transfer(
            &e.current_contract_address(),
            &borrower,
            &amount,
        );
        CollateralWithdrawn {
            series_id,
            borrower,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Burns claim tokens for USDC at par once the repurchase window has ended.
    pub fn redeem(e: &Env, series_id: u32, holder: Address, amount: i128) -> Result<(), Error> {
        holder.require_auth();
        let mut series = Self::series(e, series_id)?;
        if e.ledger().timestamp() < series.params.window_end {
            return Err(Error::WindowOpen);
        }
        if amount <= 0 || amount > series.claims {
            return Err(Error::InvalidAmount);
        }
        let principal = series.params.principal;
        let settled = series.lent == principal && series.borrowed == principal;
        if !settled || series.collected < series.claims {
            return Err(Error::SeriesNotResolved);
        }
        series.claims -= amount;
        series.collected -= amount;
        storage::set_series(e, series_id, &series);
        TokenClient::new(e, &series.claim_token).burn(&holder, &amount);
        TokenClient::new(e, &series.params.purchase_token).transfer(
            &e.current_contract_address(),
            &holder,
            &amount,
        );
        Redeemed {
            series_id,
            holder,
            amount,
        }
        .publish(e);
        Ok(())
    }

    /// Returns a borrower's collateral value and the maintenance margin it must cover.
    pub fn health(e: &Env, series_id: u32, borrower: Address) -> Result<Health, Error> {
        let series = Self::series(e, series_id)?;
        let obligation = Self::obligation(e, series_id, borrower)?;
        Ok(Health {
            collateral_value: value_of(e, &series.params, obligation.collateral)?,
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

    /// Returns the only contract that can open series, debts and claims.
    pub fn auction(e: &Env) -> Address {
        storage::auction(e)
    }
}

#[contractimpl]
impl Locker for LockerContract {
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

impl From<MathError> for Error {
    fn from(_: MathError) -> Self {
        Error::Arithmetic
    }
}

fn value_of(e: &Env, params: &SeriesParams, collateral: i128) -> Result<i128, Error> {
    let price = read_price(
        e,
        &params.oracle,
        &params.collateral_token,
        &params.purchase_token,
    )
    .ok_or(Error::OracleFailed)?;
    Ok(collateral_value(
        collateral,
        price.value,
        price.decimals,
        params.collateral_decimals,
        params.purchase_decimals,
    )?)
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
