#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, MuxedAddress, String};
use stellar_tokens::fungible::{
    burnable::FungibleBurnable,
    total_supply::{FungibleTotalSupply, TotalSupply},
    Base, Compose, FungibleToken,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
enum DataKey {
    Owner,
}

#[contract]
pub struct ClaimToken;

#[contractimpl]
impl ClaimToken {
    pub fn __constructor(e: &Env, owner: Address, decimals: u32, name: String, symbol: String) {
        Base::set_metadata(e, decimals, name, symbol);
        e.storage().instance().set(&DataKey::Owner, &owner);
    }

    /// Mints claims on a series. Owner only; the owner is the locker.
    pub fn mint(e: &Env, to: Address, amount: i128) {
        Self::owner(e).require_auth();
        e.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        <Self as FungibleToken>::ContractType::mint(e, &to, amount);
    }

    /// Returns the only account that can mint.
    pub fn owner(e: &Env) -> Address {
        e.storage()
            .instance()
            .get(&DataKey::Owner)
            .expect("owner is set by the constructor")
    }
}

#[contractimpl(contracttrait)]
impl FungibleToken for ClaimToken {
    type ContractType = Compose<(TotalSupply,)>;
}

#[contractimpl(contracttrait)]
impl FungibleTotalSupply for ClaimToken {}

#[contractimpl(contracttrait)]
impl FungibleBurnable for ClaimToken {}
