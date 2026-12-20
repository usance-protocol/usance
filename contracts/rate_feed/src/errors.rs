use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidIndex = 10,
    NotCleared = 11,
    WrongMarket = 12,
    AlreadyRecorded = 13,
    TooOld = 14,
    ThinWindow = 15,
}
