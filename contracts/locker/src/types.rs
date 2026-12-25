use soroban_sdk::{contracttype, Address};

pub use usance_interfaces::locker::Series;

// `collateral`, a sale's `lot` and held collateral are recorded units; see `Backing`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Obligation {
    pub debt: i128,
    pub collateral: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Health {
    pub collateral_value: i128,
    pub maintenance_required: i128,
}

// `debt` goes to lenders first; the rest of `target` is the penalty, of which
// the starter gets `starter_share` before the reserve.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sale {
    pub borrower: Address,
    pub starter: Address,
    pub debt: i128,
    pub target: i128,
    pub starter_share: i128,
    pub lot: i128,
    pub top: i128,
    pub price_decimals: u32,
    pub started: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SalePrice {
    pub value: i128,
    pub decimals: u32,
    pub needs_restart: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Purchase {
    pub collateral: i128,
    pub paid: i128,
}
