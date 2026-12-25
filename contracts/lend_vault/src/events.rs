use soroban_sdk::{contractevent, Address, BytesN};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deposited {
    #[topic]
    pub lender: Address,
    pub amount: i128,
    pub b_tokens: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdrawn {
    #[topic]
    pub lender: Address,
    pub to: Address,
    pub amount: i128,
    pub b_tokens: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OfferQueued {
    #[topic]
    pub lender: Address,
    pub schedule_id: u32,
    pub slot: u32,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct QueueCancelled {
    #[topic]
    pub lender: Address,
    pub schedule_id: u32,
    pub slot: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OfferCommitted {
    #[topic]
    pub lender: Address,
    pub schedule_id: u32,
    pub slot: u32,
    pub auction_id: u32,
    pub commitment: BytesN<32>,
    pub amount: i128,
    pub bond: i128,
    pub b_tokens: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Collected {
    #[topic]
    pub lender: Address,
    pub auction_id: u32,
    pub commitment: BytesN<32>,
    pub cash: i128,
    pub b_tokens: i128,
    pub claims: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Redeemed {
    #[topic]
    pub lender: Address,
    pub series_id: u32,
    pub claims: i128,
    pub paid: i128,
    pub b_tokens: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ClaimsTaken {
    #[topic]
    pub lender: Address,
    pub series_id: u32,
    pub to: Address,
    pub claims: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EmissionsClaimed {
    pub amount: i128,
    pub index: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlndPaid {
    #[topic]
    pub lender: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CapSet {
    pub cap: i128,
}
