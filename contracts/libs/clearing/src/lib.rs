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

// `offset` is the amount revealed at the order's tick before it. Fills at the
// marginal tick telescope, so each side adds up to the matched volume exactly.
pub fn offer_fill(
    clearing: &Clearing,
    tick: u32,
    offset: i128,
    amount: i128,
) -> Result<i128, ClearingError> {
    let marginal = &clearing.offers;
    if tick < marginal.tick {
        Ok(amount)
    } else if tick == marginal.tick {
        marginal_fill(marginal, offset, amount)
    } else {
        Ok(0)
    }
}

pub fn bid_fill(
    clearing: &Clearing,
    tick: u32,
    offset: i128,
    amount: i128,
) -> Result<i128, ClearingError> {
    let marginal = &clearing.bids;
    if tick > marginal.tick {
        Ok(amount)
    } else if tick == marginal.tick {
        marginal_fill(marginal, offset, amount)
    } else {
        Ok(0)
    }
}

fn marginal_fill(marginal: &Marginal, offset: i128, amount: i128) -> Result<i128, ClearingError> {
    let end = offset.checked_add(amount).ok_or(MathError::Overflow)?;
    let upto = pro_rata(end, marginal.fill, marginal.total)?;
    let before = pro_rata(offset, marginal.fill, marginal.total)?;
    Ok(upto - before)
}

#[cfg(test)]
mod tests {
    use super::*;
    use usance_fenwick::MemStore;

    type Orders<'a> = &'a [(u32, i128)];

    fn outcome(offers: Orders, bids: Orders, min_funding: i128) -> Outcome {
        let mut offer_store = MemStore::new();
        let mut bid_store = MemStore::new();
        for (tick, amount) in offers {
            add_offer(&mut offer_store, *tick, *amount).unwrap();
        }
        for (tick, amount) in bids {
            add_bid(&mut bid_store, *tick, *amount).unwrap();
        }
        clear(&offer_store, &bid_store, min_funding).unwrap()
    }

    fn cleared(offers: Orders, bids: Orders) -> Clearing {
        match outcome(offers, bids, 0) {
            Outcome::Cleared(clearing) => clearing,
            Outcome::Failed { matched } => panic!("failed with {matched}"),
        }
    }

    #[test]
    fn an_auction_fails_without_a_cross_or_below_minimum_funding() {
        let failed = |matched| Outcome::Failed { matched };
        assert_eq!(outcome(&[(100, 50)], &[], 0), failed(0));
        assert_eq!(outcome(&[], &[(100, 50)], 0), failed(0));
        assert_eq!(outcome(&[(500, 50)], &[(499, 50)], 0), failed(0));
        assert_eq!(outcome(&[(100, 50)], &[(100, 80)], 51), failed(50));
        assert!(matches!(
            outcome(&[(100, 50)], &[(100, 80)], 50),
            Outcome::Cleared(_)
        ));
    }

    #[test]
    fn the_rate_is_the_midpoint_and_each_side_is_cut_at_its_own_marginal_tick() {
        let level = cleared(&[(400, 100)], &[(400, 100)]);
        assert_eq!((level.rate_tick, level.matched), (400, 100));
        assert_eq!(offer_fill(&level, 400, 0, 100), Ok(100));
        assert_eq!(bid_fill(&level, 400, 0, 100), Ok(100));

        let long_offers = cleared(&[(100, 60), (200, 100), (200, 300)], &[(300, 160)]);
        assert_eq!(long_offers.matched, 160);
        assert_eq!(
            long_offers.offers,
            Marginal {
                tick: 200,
                fill: 100,
                total: 400
            }
        );
        assert_eq!(long_offers.rate_tick, 250);
        assert_eq!(offer_fill(&long_offers, 100, 0, 60), Ok(60));
        assert_eq!(offer_fill(&long_offers, 200, 0, 100), Ok(25));
        assert_eq!(offer_fill(&long_offers, 200, 100, 300), Ok(75));
        assert_eq!(bid_fill(&long_offers, 300, 0, 160), Ok(160));

        let long_bids = cleared(&[(100, 90)], &[(400, 30), (300, 90), (300, 30)]);
        assert_eq!(
            long_bids.bids,
            Marginal {
                tick: 300,
                fill: 60,
                total: 120
            }
        );
        assert_eq!(long_bids.rate_tick, 200);
        assert_eq!(bid_fill(&long_bids, 400, 0, 30), Ok(30));
        assert_eq!(bid_fill(&long_bids, 300, 0, 90), Ok(45));
        assert_eq!(bid_fill(&long_bids, 300, 90, 30), Ok(15));

        let gap = cleared(&[(100, 100), (150, 100)], &[(500, 100)]);
        assert_eq!(gap.rate_tick, 300);
        assert_eq!(offer_fill(&gap, 100, 0, 100), Ok(100));
        assert_eq!(offer_fill(&gap, 150, 0, 100), Ok(0));

        let thirds = cleared(&[(100, 1), (100, 1), (100, 1)], &[(100, 2)]);
        let fills = [0, 1, 2].map(|offset| offer_fill(&thirds, 100, offset, 1));
        assert_eq!(fills, [Ok(0), Ok(1), Ok(1)]);
    }

    #[test]
    fn the_lowest_and_highest_ticks_clear_and_anything_above_is_rejected() {
        assert_eq!(cleared(&[(0, 10)], &[(0, 10)]).rate_tick, 0);
        let top = cleared(&[(MAX_TICK, 10)], &[(MAX_TICK, 10)]);
        assert_eq!((top.rate_tick, top.matched), (MAX_TICK, 10));

        let mut store = MemStore::new();
        let out_of_range = Err(ClearingError::TickOutOfRange);
        assert_eq!(add_offer(&mut store, MAX_TICK + 1, 1), out_of_range);
        assert_eq!(add_bid(&mut store, MAX_TICK + 1, 1), out_of_range);
        assert_eq!(
            add_bid(&mut store, 1, 0),
            Err(ClearingError::Tree(FenwickError::AmountNotPositive))
        );
    }
}
