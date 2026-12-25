use soroban_sdk::{contracttype, Address, Bytes, BytesN};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultConfig {
    pub auction: Address,
    pub locker: Address,
    pub pool: Address,
    pub asset: Address,
    pub blnd: Address,
    pub reserve_index: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultSetup {
    pub auction: Address,
    pub pool: Address,
    pub asset: Address,
    pub blnd: Address,
    pub cap: i128,
}

// `index` is the emissions index last settled into `blnd`.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Account {
    pub b_tokens: i128,
    pub index: i128,
    pub blnd: i128,
    pub queued: u32,
    pub orders: u32,
    pub series: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Queued {
    pub amount: i128,
    pub commitment: BytesN<32>,
    pub sealed: Option<Bytes>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Position {
    pub lender: Address,
    pub amount: i128,
    pub bond: i128,
}
