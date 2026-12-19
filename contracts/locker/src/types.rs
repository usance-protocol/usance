use soroban_sdk::{contracttype, Address};
use usance_interfaces::locker::SeriesParams;

// `debt` is what borrowers still owe, `collected` what they have repaid and
// holders have not yet redeemed, `claims` the claim tokens outstanding.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Series {
    pub params: SeriesParams,
    pub claim_token: Address,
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
