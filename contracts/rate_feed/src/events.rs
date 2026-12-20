use soroban_sdk::contractevent;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Recorded {
    #[topic]
    pub term_days: u32,
    pub auction_id: u32,
    pub rate_tick: u32,
    pub matched: i128,
    pub reveal_end: u64,
}
