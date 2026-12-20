use soroban_sdk::{contractevent, Address};
use usance_interfaces::sep40::Asset;

use crate::types::FeedConfig;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FeedSet {
    #[topic]
    pub token: Address,
    pub config: FeedConfig,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct QuoteSet {
    #[topic]
    pub token: Address,
    pub unit: Asset,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PausedSet {
    #[topic]
    pub token: Address,
    pub paused: bool,
}
