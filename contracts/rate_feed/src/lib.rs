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

pub use contract::{RateFeed, RateFeedClient};
pub use errors::Error;
pub use types::{Entry, Index, TermRate};
