use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl,
    crypto::Hash,
    testutils::{MockAuth, MockAuthInvoke},
    vec,
    xdr::SorobanAuthorizationEntry,
    Address, Bytes, BytesN, Env, IntoVal, Map, String, Vec,
};
use stellar_accounts::{
    smart_account::{
        self, AuthDigestPreimage, AuthPayload, ContextRuleType, Signer, SmartAccountError,
    },
    verifiers::{ed25519, Verifier},
};
use usance_mldsa_verifier::MlDsaVerifier;

use crate::{digest, sign_entry, Account, Keys};

#[contract]
struct HybridAccount;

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
struct Ed25519Verifier;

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

#[contract]
struct Counter;

#[contractimpl]
impl Counter {
    pub fn bump(e: Env, by: Address) -> u32 {
        by.require_auth();
        let count: u32 = e.storage().instance().get(&0u32).unwrap_or(0) + 1;
        e.storage().instance().set(&0u32, &count);
        count
    }
}

#[test]
fn what_the_tool_signs_is_what_the_smart_account_accepts() {
    let env = Env::default();
    let env = &env;
    let ed_verifier = env.register(Ed25519Verifier, ());
    let pq_verifier = env.register(MlDsaVerifier, ());
    let keys = Keys::parse(&format!("{}\n{}\n", "11".repeat(32), "22".repeat(32))).unwrap();
    let other = Keys::from_seeds([3; 32], [4; 32]);
    let signers = vec![
        env,
        Signer::External(
            ed_verifier.clone(),
            Bytes::from_array(env, &keys.ed_public()),
        ),
        Signer::External(
            pq_verifier.clone(),
            Bytes::from_array(env, &keys.pq_commitment()),
        ),
    ];
    let address = env.register(HybridAccount, (signers,));
    let counter = CounterClient::new(env, &env.register(Counter, ()));
    let account = Account {
        address: (&address).into(),
        ed_verifier: (&ed_verifier).into(),
        pq_verifier: (&pq_verifier).into(),
    };

    let payload = [5u8; 32];
    let preimage = AuthDigestPreimage {
        account: address.clone(),
        signature_payload: BytesN::from_array(env, &payload),
        context_rule_ids: vec![env, 0u32],
    };
    assert_eq!(
        digest(&account.address, &payload),
        preimage.digest(env).to_array()
    );

    let invoke = MockAuthInvoke {
        contract: &counter.address,
        fn_name: "bump",
        args: (address.clone(),).into_val(env),
        sub_invokes: &[],
    };
    let entry = |keys: &Keys, account: &Account| {
        let mut entry: SorobanAuthorizationEntry = (&MockAuth {
            address: &address,
            invoke: &invoke,
        })
            .into();
        let expiration = env.ledger().sequence() + 10;
        let network_id = env.ledger().network_id().to_array();
        assert!(sign_entry(
            &mut entry, keys, account, network_id, expiration
        ));
        entry
    };

    env.set_auths(&[entry(&other, &account)]);
    assert!(counter.try_bump(&address).is_err());
    let swapped = Account {
        address: account.address.clone(),
        ed_verifier: account.pq_verifier.clone(),
        pq_verifier: account.ed_verifier.clone(),
    };
    env.set_auths(&[entry(&keys, &swapped)]);
    assert!(counter.try_bump(&address).is_err());

    let signed = entry(&keys, &account);
    env.set_auths(core::slice::from_ref(&signed));
    assert_eq!(counter.bump(&address), 1);
    env.set_auths(&[signed]);
    assert!(counter.try_bump(&address).is_err());
}
