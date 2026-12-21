use soroban_sdk::{
    contract, contractimpl, panic_with_error, xdr::FromXdr, Bytes, BytesN, Env, Vec,
};
use stellar_accounts::verifiers::Verifier;

use crate::{errors::Error, types::MlDsaSigData};

pub const CONTEXT: &[u8] = b"nido-mldsa-v1";
pub const KEY_LEN: u32 = 1952;
pub const SIGNATURE_LEN: u32 = 3309;

#[contract]
pub struct MlDsaVerifier;

#[contractimpl]
impl Verifier for MlDsaVerifier {
    type KeyData = BytesN<32>;
    type SigData = Bytes;

    /// Checks that `sig_data` carries the key behind `key_data` and its ML-DSA-65 signature of `hash`.
    fn verify(e: &Env, hash: Bytes, key_data: BytesN<32>, sig_data: Bytes) -> bool {
        if hash.len() != 32 {
            panic_with_error!(e, Error::DigestLength);
        }
        let sig = MlDsaSigData::from_xdr(e, &sig_data)
            .unwrap_or_else(|_| panic_with_error!(e, Error::SigDataEncoding));
        let public_key: BytesN<1952> = sig
            .public_key
            .clone()
            .try_into()
            .unwrap_or_else(|_| panic_with_error!(e, Error::PublicKeyLength));
        let signature: BytesN<3309> = sig
            .signature
            .try_into()
            .unwrap_or_else(|_| panic_with_error!(e, Error::SignatureLength));
        if BytesN::<32>::from(e.crypto().sha256(&sig.public_key)) != key_data {
            return false;
        }
        e.crypto().ml_dsa_65_verify(
            &public_key,
            &hash,
            &signature,
            &Bytes::from_slice(e, CONTEXT),
        );
        true
    }

    /// Returns the key commitment as the signer's canonical form.
    fn canonicalize_key(_e: &Env, key_data: BytesN<32>) -> Bytes {
        key_data.into()
    }

    /// Returns each key commitment as its canonical form, in order.
    fn batch_canonicalize_key(e: &Env, key_data: Vec<BytesN<32>>) -> Vec<Bytes> {
        Vec::from_iter(e, key_data.iter().map(Bytes::from))
    }
}
