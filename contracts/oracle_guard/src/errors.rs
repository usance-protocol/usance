use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidConfig = 10,
    SourceUnusable = 11,
    SourcesDisagree = 12,
    PriceOutsideLimit = 13,
    PriceJump = 14,
}
