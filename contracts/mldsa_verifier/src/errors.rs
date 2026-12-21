use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    DigestLength = 1,
    SigDataEncoding = 2,
    PublicKeyLength = 3,
    SignatureLength = 4,
}
