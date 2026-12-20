use soroban_sdk::{contracttype, Address};
use usance_interfaces::sep40::Asset;

// `cap_price` grows by `cap_growth_bps` a year from the moment it is set.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeedConfig {
    pub feed: Address,
    pub asset: Asset,
    pub decimals: u32,
    pub max_age: u64,
    pub max_drop_bps: u32,
    pub drop_window: u64,
    pub cap_price: i128,
    pub cap_growth_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Feed {
    pub config: FeedConfig,
    pub base: Asset,
    pub cap_since: u64,
}
