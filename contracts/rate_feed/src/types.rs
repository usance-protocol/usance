use soroban_sdk::{contracttype, Address, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Index {
    pub auction: Address,
    pub purchase_token: Address,
    pub collaterals: Vec<Address>,
    pub lookback: u64,
    pub weight_cap: i128,
    pub min_auctions: u32,
    pub min_volume: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Entry {
    pub auction_id: u32,
    pub rate_tick: u32,
    pub matched: i128,
    pub reveal_end: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TermRate {
    pub rate_tick: u32,
    pub volume: i128,
    pub auctions: u32,
    pub latest: u64,
}
