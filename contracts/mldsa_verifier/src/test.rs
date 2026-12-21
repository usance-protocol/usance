use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{xdr::ToXdr, Bytes, BytesN, Env};

use crate::{Error, MlDsaSigData, MlDsaVerifier, MlDsaVerifierClient, CONTEXT};

fn sig_data(env: &Env, public_key: &[u8], signature: &[u8]) -> Bytes {
    MlDsaSigData {
        public_key: Bytes::from_slice(env, public_key),
        signature: Bytes::from_slice(env, signature),
    }
    .to_xdr(env)
}

fn refused_with(error: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(error as u32)
}

#[test]
fn only_a_signature_by_the_committed_key_over_the_digest_verifies() {
    let env = Env::default();
    let verifier = MlDsaVerifierClient::new(&env, &env.register(MlDsaVerifier, ()));
    let key = ExpandedSigningKey::<MlDsa65>::from_seed(&[7; 32].into());
    let other = ExpandedSigningKey::<MlDsa65>::from_seed(&[8; 32].into());
    let public_key = key.verifying_key().encode();
    let other_key = other.verifying_key().encode();
    let commitment: BytesN<32> = env
        .crypto()
        .sha256(&Bytes::from_slice(&env, &public_key))
        .into();
    let digest = [9u8; 32];
    let hash = Bytes::from_array(&env, &digest);
    let sign = |key: &ExpandedSigningKey<MlDsa65>, message: &[u8], context: &[u8]| {
        key.sign_deterministic(message, context).unwrap().encode()
    };
    let signature = sign(&key, &digest, CONTEXT);
    let good = sig_data(&env, &public_key, &signature);

    assert!(verifier.verify(&hash, &commitment, &good));

    let impostor = sig_data(&env, &other_key, &sign(&other, &digest, CONTEXT));
    assert!(!verifier.verify(&hash, &commitment, &impostor));
    let no_context = sig_data(&env, &public_key, &sign(&key, &digest, b""));
    assert!(verifier
        .try_verify(&hash, &commitment, &no_context)
        .is_err());
    let elsewhere = sig_data(&env, &public_key, &sign(&key, &[1u8; 32], CONTEXT));
    assert!(verifier.try_verify(&hash, &commitment, &elsewhere).is_err());

    let short_hash = Bytes::from_array(&env, &[9u8; 31]);
    let cases = [
        (short_hash, good.clone(), Error::DigestLength),
        (
            hash.clone(),
            Bytes::from_array(&env, &[0u8; 8]),
            Error::SigDataEncoding,
        ),
        (
            hash.clone(),
            sig_data(&env, &public_key[..1312], &signature),
            Error::PublicKeyLength,
        ),
        (
            hash.clone(),
            sig_data(&env, &public_key, &signature[..3308]),
            Error::SignatureLength,
        ),
    ];
    for (hash, sig_data, error) in cases {
        assert_eq!(
            verifier.try_verify(&hash, &commitment, &sig_data),
            Err(Ok(refused_with(error)))
        );
    }
}
