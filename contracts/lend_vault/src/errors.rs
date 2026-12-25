use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidAmount = 1,
    CapReached = 2,
    InsufficientBalance = 3,
    AlreadyQueued = 4,
    NotQueued = 5,
    TooManyQueued = 6,
    TooManyOpen = 7,
    SlotNotOpen = 8,
    WrongMarket = 9,
    WrongPhase = 10,
    PositionNotFound = 11,
    NotFinal = 12,
    NotOwner = 13,
    NoClaims = 14,
    Arithmetic = 15,
    SealedTooLong = 16,
    BlendMismatch = 17,
    LockerNotSet = 18,
    NothingOwed = 19,
    InvalidRecipient = 20,
    CommitmentTaken = 21,
}
