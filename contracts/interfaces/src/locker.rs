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

// `lent` and `borrowed` count the principal settled on each side; nothing is
// redeemed until both reach the matched principal. `recovered_*` fix a shortfall.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Series {
    pub params: SeriesParams,
    pub claim_token: Address,
    pub lent: i128,
    pub borrowed: i128,
    pub debt: i128,
    pub collected: i128,
    pub claims: i128,
    pub on_sale: i128,
    pub open_sales: u32,
    pub next_sale_id: u32,
    pub recovered_cash: i128,
    pub recovered_claims: i128,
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

#[contractclient(name = "SeriesClient")]
pub trait SeriesHolder {
    fn series(env: Env, series_id: u32) -> Series;

    fn redeem(env: Env, series_id: u32, holder: Address, amount: i128) -> i128;
}
