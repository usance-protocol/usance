use soroban_sdk::Vec;

use crate::{
    errors::Error,
    types::{Entry, Index, TermRate},
};

pub const MAX_ENTRIES: u32 = 32;

// Keeps entries ordered by reveal end and drops the oldest past the limit.
pub fn insert(entries: &mut Vec<Entry>, entry: Entry) -> Result<(), Error> {
    let at = entries
        .iter()
        .position(|kept| kept.reveal_end > entry.reveal_end)
        .map_or(entries.len(), |at| at as u32);
    if entries.len() >= MAX_ENTRIES {
        if at == 0 {
            return Err(Error::TooOld);
        }
        entries.insert(at, entry);
        entries.pop_front();
    } else {
        entries.insert(at, entry);
    }
    Ok(())
}

// The lowest rate at which the capped volume at or below it reaches half the total.
pub fn term_rate(entries: &Vec<Entry>, index: &Index, now: u64) -> Result<TermRate, Error> {
    let mut window = [(0_u32, 0_i128); MAX_ENTRIES as usize];
    let mut count = 0;
    let mut total = 0;
    let mut latest = 0;
    let recent = entries
        .iter()
        .filter(|entry| now.saturating_sub(entry.reveal_end) <= index.lookback);
    for (slot, entry) in window.iter_mut().zip(recent) {
        let weight = entry.matched.min(index.weight_cap);
        *slot = (entry.rate_tick, weight);
        total += weight;
        latest = latest.max(entry.reveal_end);
        count += 1;
    }
    if count < index.min_auctions || total < index.min_volume || total <= 0 {
        return Err(Error::ThinWindow);
    }
    let window = &mut window[..count as usize];
    window.sort_unstable();
    let mut below = 0;
    for (rate_tick, weight) in window.iter() {
        below += weight;
        if 2 * below >= total {
            return Ok(TermRate {
                rate_tick: *rate_tick,
                volume: total,
                auctions: count,
                latest,
            });
        }
    }
    Err(Error::ThinWindow)
}
