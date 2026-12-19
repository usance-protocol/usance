use soroban_sdk::{contractevent, Address};
use usance_interfaces::locker::SeriesParams;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SeriesOpened {
    #[topic]
    pub series_id: u32,
    pub claim_token: Address,
    pub params: SeriesParams,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ObligationOpened {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub debt: i128,
    pub collateral: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ClaimMinted {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub to: Address,
    pub face: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Repaid {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub payer: Address,
    pub amount: i128,
    pub debt_left: i128,
    pub collateral_returned: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CollateralAdded {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CollateralWithdrawn {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Redeemed {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub holder: Address,
    pub amount: i128,
}
