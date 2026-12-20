use soroban_sdk::{contracttype, Address};
use usance_interfaces::locker::SeriesParams;

// `lent` and `borrowed` count the principal settled on each side; nothing is
// redeemed until both reach the matched principal.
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
}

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
