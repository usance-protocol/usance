use soroban_sdk::{contractclient, contracterror, contracttype, Address, Env};

// Whole `quote` tokens per whole `base` token, scaled by 10^decimals.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Price {
    pub value: i128,
    pub decimals: u32,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum OracleError {
    Unavailable = 1,
    Stale = 2,
    Capped = 3,
    Deviated = 4,
    Paused = 5,
}

#[contractclient(name = "PriceOracleClient")]
pub trait PriceOracle {
    fn price(env: Env, base: Address, quote: Address) -> Result<Price, OracleError>;
}
