use soroban_sdk::{contracttype, Address, BytesN, Vec};
use usance_interfaces::sep40::Asset;

// The provider's interface, and the key it files the asset under.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Feed {
    Sep40(Asset),
    Chainlink(BytesN<32>),
    RedStone,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Source {
    pub contract: Address,
    pub feed: Feed,
    pub decimals: u32,
    pub max_age: u64,
}

// For a market price. Above the cap, the cap is used. It grows by `growth_bps` a year.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cap {
    pub price: i128,
    pub growth_bps: u32,
}

// For a fund's published value. Outside the band there is no price until a new value is set.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Band {
    pub value: i128,
    pub growth_bps: u32,
    pub tolerance_bps: u32,
    pub discount_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Limit {
    Cap(Cap),
    Band(Band),
}

// Prices in a limit have 14 decimals.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceConfig {
    pub sources: Vec<Source>,
    pub quorum: u32,
    pub max_spread_bps: u32,
    pub limit: Limit,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceRecord {
    pub config: PriceConfig,
    pub since: u64,
}
