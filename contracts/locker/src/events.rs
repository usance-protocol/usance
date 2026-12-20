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
    pub paid: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SaleStarted {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub sale_id: u32,
    pub starter: Address,
    pub debt: i128,
    pub target: i128,
    pub lot: i128,
    pub top: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SaleRestarted {
    #[topic]
    pub series_id: u32,
    pub sale_id: u32,
    pub top: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SaleTaken {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub buyer: Address,
    pub sale_id: u32,
    pub collateral: i128,
    pub paid: i128,
    pub target_left: i128,
    pub lot_left: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SaleClosed {
    #[topic]
    pub series_id: u32,
    #[topic]
    pub borrower: Address,
    pub sale_id: u32,
    pub surplus: i128,
    pub shortfall: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SaleBreakerSet {
    pub level: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentHeld {
    #[topic]
    pub token: Address,
    #[topic]
    pub owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct HeldPaymentWithdrawn {
    #[topic]
    pub token: Address,
    #[topic]
    pub owner: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReserveWithdrawn {
    #[topic]
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}
