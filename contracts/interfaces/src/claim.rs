use soroban_sdk::{contractclient, Address, Env};

#[contractclient(name = "ClaimTokenClient")]
pub trait ClaimToken {
    fn mint(env: Env, to: Address, amount: i128);
    fn total_supply(env: Env) -> i128;
}
