#![no_std]

mod contract;
mod errors;
mod events;
mod median;
mod storage;
mod types;

#[cfg(test)]
extern crate std;

#[cfg(test)]
mod test;

pub use contract::{OracleGuard, OracleGuardClient};
pub use errors::Error;
pub use types::{Band, Cap, Feed, Limit, PriceConfig, PriceRecord, Source};
