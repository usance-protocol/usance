#![no_std]

mod contract;
mod errors;
mod types;

#[cfg(test)]
extern crate std;

#[cfg(test)]
mod test;

pub use contract::{MlDsaVerifier, MlDsaVerifierClient, CONTEXT, KEY_LEN, SIGNATURE_LEN};
pub use errors::Error;
pub use types::MlDsaSigData;
