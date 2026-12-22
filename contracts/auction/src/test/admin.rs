use ed25519_dalek::{Signer as _, SigningKey};
use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl,
    crypto::Hash,
    testutils::{MockAuth, MockAuthInvoke},
    vec,
    xdr::{
        self, HashIdPreimage, HashIdPreimageSorobanAuthorization, Limits, ScVal,
        SorobanAuthorizationEntry, SorobanCredentials, ToXdr, WriteXdr,
    },
    Address, Bytes, BytesN, Env, IntoVal, Map, String, TryFromVal, Vec,
};
use stellar_accounts::{
    smart_account::{
        self, AuthDigestPreimage, AuthPayload, ContextRuleType, Signer, SmartAccountError,
    },
    verifiers::{ed25519, Verifier},
};
use usance_mldsa_verifier::{MlDsaSigData, MlDsaVerifier, CONTEXT};

use usance_locker::LockerContract;

use super::setup::claim_wasm;
use crate::{AuctionContract, AuctionContractClient};

pub(super) type Sign<'a> = &'a dyn Fn(&[u8; 32]) -> Map<Signer, Bytes>;

#[contract]
pub(super) struct HybridAccount;

#[contractimpl]
impl HybridAccount {
    pub fn __constructor(e: &Env, signers: Vec<Signer>) {
        smart_account::add_context_rule(
            e,
            &ContextRuleType::Default,
            &String::from_str(e, "both keys"),
            None,
            &signers,
            &Map::new(e),
        );
    }
}

#[contractimpl]
impl CustomAccountInterface for HybridAccount {
    type Error = SmartAccountError;
    type Signature = AuthPayload;

    fn __check_auth(
        e: Env,
        signature_payload: Hash<32>,
        signatures: AuthPayload,
        auth_contexts: Vec<Context>,
    ) -> Result<(), SmartAccountError> {
        smart_account::do_check_auth(&e, &signature_payload, &signatures, &auth_contexts)
    }
}

#[contract]
pub(super) struct Ed25519Verifier;

#[contractimpl]
impl Verifier for Ed25519Verifier {
    type KeyData = BytesN<32>;
    type SigData = BytesN<64>;

    fn verify(e: &Env, hash: Bytes, key_data: BytesN<32>, sig_data: BytesN<64>) -> bool {
        ed25519::verify(e, &hash, &key_data, &sig_data)
    }

    fn canonicalize_key(e: &Env, key_data: BytesN<32>) -> Bytes {
        ed25519::canonicalize_key(e, &key_data)
    }

    fn batch_canonicalize_key(e: &Env, key_data: Vec<BytesN<32>>) -> Vec<Bytes> {
        ed25519::batch_canonicalize_key(e, &key_data)
    }
}

pub(super) struct Hybrid {
    pub(super) address: Address,
    pub(super) ed: SigningKey,
    pub(super) pq: ExpandedSigningKey<MlDsa65>,
    pub(super) ed_signer: Signer,
    pub(super) pq_signer: Signer,
}

pub(super) fn hybrid(env: &Env, ed_verifier: &Address, pq_verifier: &Address, seed: u8) -> Hybrid {
    let ed = SigningKey::from_bytes(&[seed; 32]);
    let pq = ExpandedSigningKey::<MlDsa65>::from_seed(&[seed; 32].into());
    let ed_key = Bytes::from_array(env, &ed.verifying_key().to_bytes());
    let pq_key = Bytes::from_slice(env, &pq.verifying_key().encode());
    let ed_signer = Signer::External(ed_verifier.clone(), ed_key);
    let pq_signer = Signer::External(pq_verifier.clone(), env.crypto().sha256(&pq_key).into());
    let signers = vec![env, ed_signer.clone(), pq_signer.clone()];
    let address = env.register(HybridAccount, (signers,));
    Hybrid {
        address,
        ed,
        pq,
        ed_signer,
        pq_signer,
    }
}

pub(super) fn ed_sig(env: &Env, key: &SigningKey, digest: &[u8; 32]) -> Bytes {
    Bytes::from_array(env, &key.sign(digest).to_bytes())
}

fn pq_sig(env: &Env, key: &ExpandedSigningKey<MlDsa65>, message: &[u8], context: &[u8]) -> Bytes {
    MlDsaSigData {
        public_key: Bytes::from_slice(env, &key.verifying_key().encode()),
        signature: Bytes::from_slice(
            env,
            &key.sign_deterministic(message, context).unwrap().encode(),
        ),
    }
    .to_xdr(env)
}

pub(super) fn both(env: &Env, account: &Hybrid, digest: &[u8; 32]) -> Map<Signer, Bytes> {
    Map::from_array(
        env,
        [
            (account.ed_signer.clone(), ed_sig(env, &account.ed, digest)),
            (
                account.pq_signer.clone(),
                pq_sig(env, &account.pq, digest, CONTEXT),
            ),
        ],
    )
}

pub(super) fn call<'a>(
    contract: &'a Address,
    fn_name: &'a str,
    args: soroban_sdk::Vec<soroban_sdk::Val>,
) -> MockAuthInvoke<'a> {
    MockAuthInvoke {
        contract,
        fn_name,
        args,
        sub_invokes: &[],
    }
}

pub(super) fn entry(
    env: &Env,
    account: &Address,
    invoke: &MockAuthInvoke,
    sign: impl Fn(&[u8; 32]) -> Map<Signer, Bytes>,
) -> SorobanAuthorizationEntry {
    let mut entry: SorobanAuthorizationEntry = (&MockAuth {
        address: account,
        invoke,
    })
        .into();
    let SorobanCredentials::Address(credentials) = &mut entry.credentials else {
        panic!("address credentials");
    };
    let preimage = HashIdPreimage::SorobanAuthorization(HashIdPreimageSorobanAuthorization {
        network_id: xdr::Hash(env.ledger().network_id().to_array()),
        nonce: credentials.nonce,
        signature_expiration_ledger: credentials.signature_expiration_ledger,
        invocation: entry.root_invocation.clone(),
    });
    let preimage = preimage.to_xdr(Limits::none()).unwrap();
    let signature_payload = env.crypto().sha256(&Bytes::from_slice(env, &preimage));
    let context_rule_ids = vec![env, 0u32];
    let digest = AuthDigestPreimage {
        account: account.clone(),
        signature_payload: signature_payload.to_bytes(),
        context_rule_ids: context_rule_ids.clone(),
    }
    .digest(env)
    .to_array();
    let payload = AuthPayload {
        signers: sign(&digest),
        context_rule_ids,
    };
    credentials.signature = ScVal::try_from_val(
        env,
        &IntoVal::<Env, soroban_sdk::Val>::into_val(&payload, env),
    )
    .unwrap();
    entry
}

#[test]
fn admin_and_guardian_act_only_with_both_of_their_own_keys() {
    let env = Env::default();
    let env = &env;
    let ed_verifier = env.register(Ed25519Verifier, ());
    let pq_verifier = env.register(MlDsaVerifier, ());
    let admin = hybrid(env, &ed_verifier, &pq_verifier, 1);
    let guardian = hybrid(env, &ed_verifier, &pq_verifier, 2);
    let auction = AuctionContractClient::new(
        env,
        &env.register(
            AuctionContract,
            (
                admin.address.clone(),
                guardian.address.clone(),
                Address::generate(env),
            ),
        ),
    );
    let claim_wasm = env.deployer().upload_contract_wasm(claim_wasm::WASM);
    let locker = env.register(
        LockerContract,
        (
            admin.address.clone(),
            guardian.address.clone(),
            auction.address.clone(),
            claim_wasm,
        ),
    );

    let set_locker = call(
        &auction.address,
        "set_locker",
        (locker.clone(),).into_val(env),
    );
    let set = |sign: Sign| {
        env.set_auths(&[entry(env, &admin.address, &set_locker, sign)]);
        auction.try_set_locker(&locker)
    };
    let refused: [Sign; 7] = [
        &|d| Map::from_array(env, [(admin.ed_signer.clone(), ed_sig(env, &admin.ed, d))]),
        &|d| {
            Map::from_array(
                env,
                [(admin.pq_signer.clone(), pq_sig(env, &admin.pq, d, CONTEXT))],
            )
        },
        &|d| {
            Map::from_array(
                env,
                [
                    (admin.ed_signer.clone(), ed_sig(env, &admin.ed, d)),
                    (
                        guardian.pq_signer.clone(),
                        pq_sig(env, &guardian.pq, d, CONTEXT),
                    ),
                ],
            )
        },
        &|d| {
            Map::from_array(
                env,
                [
                    (admin.ed_signer.clone(), ed_sig(env, &admin.ed, d)),
                    (
                        admin.pq_signer.clone(),
                        pq_sig(env, &guardian.pq, d, CONTEXT),
                    ),
                ],
            )
        },
        &|d| {
            Map::from_array(
                env,
                [
                    (admin.ed_signer.clone(), ed_sig(env, &guardian.ed, d)),
                    (admin.pq_signer.clone(), pq_sig(env, &admin.pq, d, CONTEXT)),
                ],
            )
        },
        &|d| {
            Map::from_array(
                env,
                [
                    (admin.ed_signer.clone(), ed_sig(env, &admin.ed, d)),
                    (
                        admin.pq_signer.clone(),
                        pq_sig(env, &admin.pq, &[0u8; 32], CONTEXT),
                    ),
                ],
            )
        },
        &|d| {
            Map::from_array(
                env,
                [
                    (admin.ed_signer.clone(), ed_sig(env, &admin.ed, d)),
                    (admin.pq_signer.clone(), pq_sig(env, &admin.pq, d, b"")),
                ],
            )
        },
    ];
    for sign in refused {
        assert!(set(sign).is_err());
        assert_eq!(auction.locker(), None);
    }
    assert!(set(&|d| both(env, &admin, d)).is_ok());
    assert_eq!(auction.locker(), Some(locker));

    let pause = call(
        &auction.address,
        "pause",
        (guardian.address.clone(),).into_val(env),
    );
    let unpause = call(
        &auction.address,
        "unpause",
        (guardian.address.clone(),).into_val(env),
    );
    let admin_pause = call(
        &auction.address,
        "pause",
        (admin.address.clone(),).into_val(env),
    );
    env.set_auths(&[entry(env, &admin.address, &admin_pause, |d| {
        both(env, &admin, d)
    })]);
    assert!(auction.try_pause(&admin.address).is_err());
    env.set_auths(&[entry(env, &guardian.address, &pause, |d| {
        Map::from_array(
            env,
            [(guardian.ed_signer.clone(), ed_sig(env, &guardian.ed, d))],
        )
    })]);
    assert!(auction.try_pause(&guardian.address).is_err());
    assert!(!auction.paused());

    let paused = entry(env, &guardian.address, &pause, |d| both(env, &guardian, d));
    env.set_auths(core::slice::from_ref(&paused));
    auction.pause(&guardian.address);
    assert!(auction.paused());
    env.set_auths(&[entry(env, &guardian.address, &unpause, |d| {
        both(env, &guardian, d)
    })]);
    auction.unpause(&guardian.address);
    env.set_auths(&[paused]);
    assert!(auction.try_pause(&guardian.address).is_err());
    assert!(!auction.paused());
}
