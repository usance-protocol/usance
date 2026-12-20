use soroban_sdk::{contracttype, Address};
use usance_interfaces::locker::SeriesParams;

// `lent` and `borrowed` count the principal settled on each side; nothing is
// redeemed until both reach the matched principal. `recovered_*` fix a shortfall.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Series {
    pub params: SeriesParams,
    pub claim_token: Address,
    pub lent: i128,
    pub borrowed: i128,
    pub debt: i128,
    pub collected: i128,
    pub claims: i128,
    pub on_sale: i128,
    pub open_sales: u32,
    pub next_sale_id: u32,
    pub recovered_cash: i128,
    pub recovered_claims: i128,
}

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
