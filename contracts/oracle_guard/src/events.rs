use soroban_sdk::{contractevent, Address};

use crate::types::PriceConfig;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SourcesSet {
    #[topic]
    pub token: Address,
    pub config: PriceConfig,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PausedSet {
    #[topic]
    pub token: Address,
    pub paused: bool,
}
