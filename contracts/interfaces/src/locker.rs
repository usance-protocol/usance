use soroban_sdk::{contractclient, contracttype, Address, Env};

// Fixed when the auction clears, so nothing can change under a live loan.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SeriesParams {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub oracle: Address,
    pub purchase_decimals: u32,
    pub collateral_decimals: u32,
    pub maturity: u64,
    pub window_end: u64,
    pub initial_margin_bps: u32,
    pub maintenance_margin_bps: u32,
    pub principal: i128,
}

#[contractclient(name = "LockerClient")]
pub trait Locker {
    fn open_series(env: Env, series_id: u32, params: SeriesParams) -> Address;

    fn open_obligation(
        env: Env,
        series_id: u32,
        borrower: Address,
        principal: i128,
        debt: i128,
        collateral: i128,
    );

    fn mint_claim(env: Env, series_id: u32, to: Address, principal: i128, face: i128);
}
