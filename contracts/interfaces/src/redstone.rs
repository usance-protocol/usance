use soroban_sdk::{contractclient, Env, U256};

// The part of RedStone's one-asset feed the oracle guard reads. Time is in milliseconds.
#[contractclient(name = "RedStoneFeedClient")]
pub trait RedStoneFeed {
    fn decimals(env: Env) -> u64;

    fn read_price_and_timestamp(env: Env) -> (U256, u64);
}
