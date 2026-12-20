use soroban_sdk::{contractclient, contracttype, BytesN, Env, I256};

// The part of Chainlink's data feeds proxy the oracle guard reads. Time is in seconds.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Round {
    pub answer: I256,
    pub round_id: u64,
    pub timestamp: u64,
}

#[contractclient(name = "ChainlinkProxyClient")]
pub trait ChainlinkProxy {
    fn latest_round(env: Env, data_id: BytesN<32>, decimals: u32) -> Round;
}
