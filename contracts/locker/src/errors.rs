use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    SeriesNotFound = 1,
    SeriesExists = 2,
    ObligationNotFound = 3,
    InvalidAmount = 4,
    RepayAboveDebt = 5,
    WindowClosed = 6,
    WindowOpen = 7,
    InsufficientCollateral = 8,
    OracleFailed = 9,
    SeriesNotResolved = 10,
    Arithmetic = 11,
    Healthy = 12,
    SaleCapReached = 13,
    SalesStopped = 14,
    SaleNotFound = 15,
    RestartNeeded = 16,
    RestartNotNeeded = 17,
    PriceTooHigh = 18,
    LeavesDust = 19,
    InvalidLevel = 20,
    NothingOwed = 21,
    InsufficientReserve = 22,
    CollateralShort = 23,
    CollateralLeft = 24,
}
