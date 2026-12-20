use soroban_sdk::{contractclient, contracttype, Address, Env};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Observation {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub term_days: u32,
    pub reveal_end: u64,
    pub rate_tick: u32,
    pub matched: i128,
}

#[contractclient(name = "AuctionViewClient")]
pub trait AuctionView {
    fn observation(env: Env, auction_id: u32) -> Option<Observation>;
}
