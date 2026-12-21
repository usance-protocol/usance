use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    DelayBelowFloor = 1,
    DelayAboveMaximum = 2,
    Stale = 3,
    NotAllowedToCancel = 4,
    NoProposer = 5,
    NoCanceller = 6,
    ContextMismatch = 7,
    NotSelf = 8,
}
