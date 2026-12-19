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
}
