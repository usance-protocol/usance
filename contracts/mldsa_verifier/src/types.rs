use soroban_sdk::{contracttype, Bytes};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MlDsaSigData {
    pub public_key: Bytes,
    pub signature: Bytes,
}
