use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AuctionNotFound = 1,
    InvalidSchedule = 2,
    InvalidRateCap = 3,
    InvalidTerm = 4,
    InvalidLimits = 5,
    InvalidBond = 6,
    InvalidMargin = 7,
    SameToken = 8,
    WrongPhase = 9,
    AmountTooSmall = 10,
    InsufficientCollateral = 11,
    OracleFailed = 12,
    OrderNotFound = 13,
    Arithmetic = 14,
    WrongOrderStatus = 15,
    RateAboveCap = 16,
    CommitmentMismatch = 17,
    NotRefundable = 18,
    InsufficientReserve = 19,
    InvalidFee = 20,
    LockerNotSet = 21,
    LockerAlreadySet = 22,
    InvalidLiquidation = 23,
    NothingOwed = 24,
    TokenRoleTaken = 25,
    WrongLocker = 26,
}
