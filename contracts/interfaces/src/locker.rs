use soroban_sdk::{contractclient, contracttype, Address, Env};

// `buf` sets the start price over the guarded price, `cut` the fall per `step`
// seconds. A sale restarts after `tail` seconds or below `cusp` of its start.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LiquidationParams {
    pub buf_bps: u32,
    pub cut_bps: u32,
    pub step: u64,
    pub tail: u64,
    pub cusp_bps: u32,
    pub penalty_bps: u32,
    pub starter_share_bps: u32,
    pub dust: i128,
    pub cap: i128,
}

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
    pub liquidation: LiquidationParams,
}

#[contractclient(name = "LockerClient")]
pub trait Locker {
    fn lock_collateral(env: Env, token: Address, from: Address, amount: i128);

    fn release_collateral(env: Env, token: Address, to: Address, amount: i128);

    fn backed(env: Env, token: Address, amount: i128) -> i128;
    fn auction(env: Env) -> Address;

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
