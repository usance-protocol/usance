#![no_std]

pub mod commitment;
mod contract;
mod errors;
mod events;
mod storage;
mod types;

#[cfg(test)]
extern crate std;

#[cfg(test)]
mod test;

pub use contract::{AuctionContract, AuctionContractClient};
pub use errors::Error;
pub use types::{
    Auction, AuctionConfig, AuctionStatus, Calendar, ClearingResult, Market, Order, OrderKey,
    OrderStatus, Origin, Phase, Schedule, Side, Terms, Window,
};
