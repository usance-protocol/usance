#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Bytes, Env,
};
use usance_interfaces::{
    sep40::{Asset, PriceData, PriceFeed},
    ttl,
};

const TESTNET: &[u8] = b"Test SDF Network ; September 2015";

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    TestnetOnly = 1,
    InvalidPrice = 2,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    Base,
    Decimals,
    Price(Asset),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceSet {
    pub asset: Asset,
    pub price: i128,
}

#[contract]
pub struct TestValueFeed;

#[contractimpl]
impl TestValueFeed {
    pub fn __constructor(e: &Env, admin: Address, base: Asset, decimals: u32) {
        let testnet = e.crypto().sha256(&Bytes::from_slice(e, TESTNET));
        if e.ledger().network_id() != testnet.to_bytes() {
            panic_with_error!(e, Error::TestnetOnly);
        }
        e.storage().instance().set(&DataKey::Admin, &admin);
        e.storage().instance().set(&DataKey::Base, &base);
        e.storage().instance().set(&DataKey::Decimals, &decimals);
    }

    /// Publishes a stand-in asset's value at the current ledger time. Admin only.
    pub fn set_price(e: &Env, asset: Asset, price: i128) -> Result<(), Error> {
        Self::admin(e).require_auth();
        if price <= 0 {
            return Err(Error::InvalidPrice);
        }
        let key = DataKey::Price(asset.clone());
        let data = PriceData {
            price,
            timestamp: e.ledger().timestamp(),
        };
        e.storage().persistent().set(&key, &data);
        ttl::extend_shared(e, &key);
        ttl::extend_instance(e);
        PriceSet { asset, price }.publish(e);
        Ok(())
    }

    /// Returns the only account that can publish values.
    pub fn admin(e: &Env) -> Address {
        e.storage()
            .instance()
            .get(&DataKey::Admin)
            .expect("set by the constructor")
    }
}

#[contractimpl]
impl PriceFeed for TestValueFeed {
    fn base(e: Env) -> Asset {
        e.storage()
            .instance()
            .get(&DataKey::Base)
            .expect("set by the constructor")
    }

    fn decimals(e: Env) -> u32 {
        e.storage()
            .instance()
            .get(&DataKey::Decimals)
            .expect("set by the constructor")
    }

    fn lastprice(e: Env, asset: Asset) -> Option<PriceData> {
        e.storage().persistent().get(&DataKey::Price(asset))
    }
}

#[cfg(test)]
extern crate std;
#[cfg(test)]
mod test;
