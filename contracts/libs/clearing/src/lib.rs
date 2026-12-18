#![no_std]

use usance_fenwick::{add, lower_bound, prefix_sum, total, FenwickError, NodeStore, SIZE};
use usance_math::{pro_rata, MathError};

pub const MAX_TICK: u32 = SIZE - 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ClearingError {
    TickOutOfRange,
    Tree(FenwickError),
    Math(MathError),
    Inconsistent,
}

impl From<FenwickError> for ClearingError {
    fn from(error: FenwickError) -> Self {
        Self::Tree(error)
    }
}

impl From<MathError> for ClearingError {
    fn from(error: MathError) -> Self {
        Self::Math(error)
    }
}

// The last tick of a side that trades. Orders at it share `fill` out of `total`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Marginal {
    pub tick: u32,
    pub fill: i128,
    pub total: i128,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Clearing {
    pub rate_tick: u32,
    pub matched: i128,
    pub offers: Marginal,
    pub bids: Marginal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome {
    Failed { matched: i128 },
    Cleared(Clearing),
}

// Offers sit at tick + 1 and bids at tick + 2, so one index compares supply at a
// rate with demand at the same rate.
pub fn add_offer<S: NodeStore>(
    offers: &mut S,
    tick: u32,
    amount: i128,
) -> Result<(), ClearingError> {
    if tick > MAX_TICK {
        return Err(ClearingError::TickOutOfRange);
    }
    Ok(add(offers, tick + 1, amount)?)
}

pub fn add_bid<S: NodeStore>(bids: &mut S, tick: u32, amount: i128) -> Result<(), ClearingError> {
    if tick > MAX_TICK {
        return Err(ClearingError::TickOutOfRange);
    }
    Ok(add(bids, tick + 2, amount)?)
}

pub fn clear<S: NodeStore>(
    offers: &S,
    bids: &S,
    min_funding: i128,
) -> Result<Outcome, ClearingError> {
    let total_bids = total(bids);
    if total_bids == 0 || total(offers) == 0 {
        return Ok(Outcome::Failed { matched: 0 });
    }

    let crossing = lower_bound(&[offers, bids], total_bids).ok_or(ClearingError::Inconsistent)?;
    let demand_at_crossing = total_bids - prefix_sum(bids, crossing)?;
    let supply_below_crossing = prefix_sum(offers, crossing - 1)?;
    let matched = demand_at_crossing.max(supply_below_crossing);
    if matched == 0 || matched < min_funding {
        return Ok(Outcome::Failed { matched });
    }

    let offer_index = lower_bound(&[offers], matched).ok_or(ClearingError::Inconsistent)?;
    let offers_below = prefix_sum(offers, offer_index - 1)?;
    let offer_marginal = Marginal {
        tick: offer_index - 1,
        fill: matched - offers_below,
        total: prefix_sum(offers, offer_index)? - offers_below,
    };

    let bid_index =
        lower_bound(&[bids], total_bids - matched + 1).ok_or(ClearingError::Inconsistent)?;
    if bid_index < 2 {
        return Err(ClearingError::Inconsistent);
    }
    let bids_above = total_bids - prefix_sum(bids, bid_index)?;
    let bid_marginal = Marginal {
        tick: bid_index - 2,
        fill: matched - bids_above,
        total: total_bids - prefix_sum(bids, bid_index - 1)? - bids_above,
    };

    if offer_marginal.tick > bid_marginal.tick {
        return Err(ClearingError::Inconsistent);
    }
    Ok(Outcome::Cleared(Clearing {
        rate_tick: (offer_marginal.tick + bid_marginal.tick) / 2,
        matched,
        offers: offer_marginal,
        bids: bid_marginal,
    }))
}

pub fn offer_fill(clearing: &Clearing, tick: u32, amount: i128) -> Result<i128, ClearingError> {
    let marginal = &clearing.offers;
    if tick < marginal.tick {
        Ok(amount)
    } else if tick == marginal.tick {
        Ok(pro_rata(amount, marginal.fill, marginal.total)?)
    } else {
        Ok(0)
    }
}

pub fn bid_fill(clearing: &Clearing, tick: u32, amount: i128) -> Result<i128, ClearingError> {
    let marginal = &clearing.bids;
    if tick > marginal.tick {
        Ok(amount)
    } else if tick == marginal.tick {
        Ok(pro_rata(amount, marginal.fill, marginal.total)?)
    } else {
        Ok(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use usance_fenwick::MemStore;

    fn book(offers: &[(u32, i128)], bids: &[(u32, i128)]) -> (MemStore, MemStore) {
        let mut offer_store = MemStore::new();
        let mut bid_store = MemStore::new();
        for (tick, amount) in offers {
            add_offer(&mut offer_store, *tick, *amount).unwrap();
        }
        for (tick, amount) in bids {
            add_bid(&mut bid_store, *tick, *amount).unwrap();
        }
        (offer_store, bid_store)
    }

    fn cleared(offers: &[(u32, i128)], bids: &[(u32, i128)]) -> Clearing {
        let (offer_store, bid_store) = book(offers, bids);
        match clear(&offer_store, &bid_store, 0).unwrap() {
            Outcome::Cleared(clearing) => clearing,
            Outcome::Failed { matched } => panic!("failed with {matched}"),
        }
    }

    #[test]
    fn an_empty_side_fails() {
        let (offers, bids) = book(&[(100, 50)], &[]);
        assert_eq!(clear(&offers, &bids, 0), Ok(Outcome::Failed { matched: 0 }));
        let (offers, bids) = book(&[], &[(100, 50)]);
        assert_eq!(clear(&offers, &bids, 0), Ok(Outcome::Failed { matched: 0 }));
    }

    #[test]
    fn rates_that_do_not_cross_fail() {
        let (offers, bids) = book(&[(500, 50)], &[(499, 50)]);
        assert_eq!(clear(&offers, &bids, 0), Ok(Outcome::Failed { matched: 0 }));
    }

    #[test]
    fn volume_below_the_minimum_fails_and_reports_it() {
        let (offers, bids) = book(&[(100, 50)], &[(100, 80)]);
        assert_eq!(
            clear(&offers, &bids, 51),
            Ok(Outcome::Failed { matched: 50 })
        );
    }

    #[test]
    fn one_bid_and_one_offer_at_the_same_rate_clear_there() {
        let clearing = cleared(&[(400, 100)], &[(400, 100)]);
        assert_eq!(clearing.rate_tick, 400);
        assert_eq!(clearing.matched, 100);
        assert_eq!(offer_fill(&clearing, 400, 100), Ok(100));
        assert_eq!(bid_fill(&clearing, 400, 100), Ok(100));
    }

    #[test]
    fn the_rate_is_the_midpoint_of_the_marginal_offer_and_bid() {
        let clearing = cleared(&[(100, 100)], &[(501, 100)]);
        assert_eq!(clearing.rate_tick, 300);
    }

    #[test]
    fn excess_offers_at_the_marginal_rate_are_cut_pro_rata() {
        let clearing = cleared(&[(100, 60), (200, 100), (200, 300)], &[(300, 160)]);
        assert_eq!(clearing.matched, 160);
        assert_eq!(
            clearing.offers,
            Marginal {
                tick: 200,
                fill: 100,
                total: 400
            }
        );
        assert_eq!(offer_fill(&clearing, 100, 60), Ok(60));
        assert_eq!(offer_fill(&clearing, 200, 100), Ok(25));
        assert_eq!(offer_fill(&clearing, 200, 300), Ok(75));
        assert_eq!(bid_fill(&clearing, 300, 160), Ok(160));
    }

    #[test]
    fn excess_bids_at_the_marginal_rate_are_cut_pro_rata() {
        let clearing = cleared(&[(100, 90)], &[(400, 30), (300, 90), (300, 30)]);
        assert_eq!(clearing.matched, 90);
        assert_eq!(
            clearing.bids,
            Marginal {
                tick: 300,
                fill: 60,
                total: 120
            }
        );
        assert_eq!(bid_fill(&clearing, 400, 30), Ok(30));
        assert_eq!(bid_fill(&clearing, 300, 90), Ok(45));
        assert_eq!(bid_fill(&clearing, 300, 30), Ok(15));
    }

    #[test]
    fn an_offer_better_than_the_rate_but_past_the_volume_gets_nothing() {
        let clearing = cleared(&[(100, 100), (150, 100)], &[(500, 100)]);
        assert_eq!(clearing.rate_tick, 300);
        assert_eq!(offer_fill(&clearing, 100, 100), Ok(100));
        assert_eq!(offer_fill(&clearing, 150, 100), Ok(0));
    }

    #[test]
    fn the_lowest_and_highest_ticks_clear() {
        let clearing = cleared(&[(0, 10)], &[(0, 10)]);
        assert_eq!(clearing.rate_tick, 0);
        let clearing = cleared(&[(MAX_TICK, 10)], &[(MAX_TICK, 10)]);
        assert_eq!(clearing.rate_tick, MAX_TICK);
        assert_eq!(clearing.matched, 10);
    }

    #[test]
    fn ticks_above_the_maximum_are_rejected() {
        let mut store = MemStore::new();
        assert_eq!(
            add_offer(&mut store, MAX_TICK + 1, 1),
            Err(ClearingError::TickOutOfRange)
        );
        assert_eq!(
            add_bid(&mut store, MAX_TICK + 1, 1),
            Err(ClearingError::TickOutOfRange)
        );
    }
}
