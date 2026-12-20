use soroban_sdk::{contract, contractimpl, panic_with_error, Env};
use usance_interfaces::auction::AuctionViewClient;

use crate::{
    errors::Error,
    events::Recorded,
    median::{self, MAX_ENTRIES},
    storage,
    types::{Entry, Index, TermRate},
};

const MAX_COLLATERALS: u32 = 8;

#[contract]
pub struct RateFeed;

#[contractimpl]
impl RateFeed {
    pub fn __constructor(e: &Env, index: Index) {
        if !is_valid(&index) {
            panic_with_error!(e, Error::InvalidIndex);
        }
        storage::set_index(e, &index);
    }

    /// Adds a cleared auction of this index to its term's window. Anyone may call it.
    pub fn record(e: &Env, auction_id: u32) -> Result<(), Error> {
        if storage::is_recorded(e, auction_id) {
            return Err(Error::AlreadyRecorded);
        }
        let index = storage::get_index(e);
        let seen = AuctionViewClient::new(e, &index.auction)
            .observation(&auction_id)
            .filter(|seen| seen.matched > 0)
            .ok_or(Error::NotCleared)?;
        let market = seen.purchase_token == index.purchase_token
            && index.collaterals.contains(&seen.collateral_token);
        if !market {
            return Err(Error::WrongMarket);
        }
        if e.ledger().timestamp().saturating_sub(seen.reveal_end) > index.lookback {
            return Err(Error::TooOld);
        }
        let entry = Entry {
            auction_id,
            rate_tick: seen.rate_tick,
            matched: seen.matched,
            reveal_end: seen.reveal_end,
        };
        let mut entries = storage::get_entries(e, seen.term_days);
        median::insert(&mut entries, entry)?;
        storage::set_entries(e, seen.term_days, &entries);
        storage::set_recorded(e, auction_id);
        storage::extend_instance(e);
        Recorded {
            term_days: seen.term_days,
            auction_id,
            rate_tick: seen.rate_tick,
            matched: seen.matched,
            reveal_end: seen.reveal_end,
        }
        .publish(e);
        Ok(())
    }

    /// Returns the volume-weighted median rate of a term's recent auctions.
    pub fn term_rate(e: &Env, term_days: u32) -> Result<TermRate, Error> {
        let entries = storage::get_entries(e, term_days);
        median::term_rate(&entries, &storage::get_index(e), e.ledger().timestamp())
    }

    /// Returns the most recent auction recorded for a term, with its reveal end.
    pub fn last_auction(e: &Env, term_days: u32) -> Option<Entry> {
        storage::get_entries(e, term_days).last()
    }

    /// Returns the index this feed was set up with.
    pub fn index(e: &Env) -> Index {
        storage::get_index(e)
    }
}

pub(crate) fn is_valid(index: &Index) -> bool {
    let collaterals = &index.collaterals;
    let distinct = collaterals.iter().enumerate().all(|(at, token)| {
        token != index.purchase_token && collaterals.first_index_of(&token) == Some(at as u32)
    });
    let ceiling = index.weight_cap.checked_mul(2 * i128::from(MAX_ENTRIES));
    (1..=MAX_COLLATERALS).contains(&collaterals.len())
        && distinct
        && index.lookback > 0
        && index.weight_cap > 0
        && ceiling.is_some()
        && (1..=MAX_ENTRIES).contains(&index.min_auctions)
        && index.min_volume >= 0
        && index.min_volume <= index.weight_cap * i128::from(MAX_ENTRIES)
}
