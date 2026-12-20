use soroban_sdk::{contractclient, contracttype, Address, Env, Symbol};

// The part of SEP-40 the oracle guard reads.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Asset {
    Stellar(Address),
    Other(Symbol),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceData {
    pub price: i128,
    pub timestamp: u64,
}

#[contractclient(name = "PriceFeedClient")]
pub trait PriceFeed {
    fn base(env: Env) -> Asset;

    fn decimals(env: Env) -> u32;

    fn price(env: Env, asset: Asset, timestamp: u64) -> Option<PriceData>;

    fn lastprice(env: Env, asset: Asset) -> Option<PriceData>;
}
