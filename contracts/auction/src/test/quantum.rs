use ml_dsa::{ExpandedSigningKey, MlDsa65};
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    testutils::{MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    xdr::{
        self, HashIdPreimage, HashIdPreimageSorobanAuthorization, Limits, ScBytes, ScVal,
        SorobanAuthorizationEntry, SorobanCredentials, WriteXdr,
    },
    Address, Bytes, BytesN, Env, IntoVal, Val, Vec,
};

use super::setup::{Fixture, LOAN_DEBT, LOAN_FACE, UNIT, WINDOW_END};
use crate::Side;

const KEY_LEN: usize = 1952;
const SIGNATURE_LEN: usize = 3309;
const K: i128 = 1_000 * UNIT;
const BOND: i128 = 5 * UNIT;
const COLLATERAL: i128 = 1_200 * UNIT;

#[contracttype]
enum AccountKey {
    Owner,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
enum AccountError {
    NoOwner = 1,
}

#[contract]
struct MlDsaAccount;

#[contractimpl]
impl MlDsaAccount {
    pub fn __constructor(env: Env, public_key: BytesN<KEY_LEN>) {
        env.storage()
            .instance()
            .set(&AccountKey::Owner, &public_key);
    }
}

#[contractimpl]
impl CustomAccountInterface for MlDsaAccount {
    type Signature = BytesN<SIGNATURE_LEN>;
    type Error = AccountError;

    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: BytesN<SIGNATURE_LEN>,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), AccountError> {
        let public_key: BytesN<KEY_LEN> = env
            .storage()
            .instance()
            .get(&AccountKey::Owner)
            .ok_or(AccountError::NoOwner)?;
        env.crypto().ml_dsa_65_verify(
            &public_key,
            &signature_payload.into(),
            &signature,
            &Bytes::new(&env),
        );
        Ok(())
    }
}

struct Signer {
    address: Address,
    key: ExpandedSigningKey<MlDsa65>,
}

fn signer(env: &Env, seed: u8) -> Signer {
    let key = ExpandedSigningKey::<MlDsa65>::from_seed(&[seed; 32].into());
    let public_key = BytesN::<KEY_LEN>::from_array(env, &key.verifying_key().encode().into());
    let address = env.register(MlDsaAccount, (public_key,));
    Signer { address, key }
}

fn call<'a>(
    contract: &'a Address,
    fn_name: &'a str,
    args: Vec<Val>,
    sub_invokes: &'a [MockAuthInvoke<'a>],
) -> MockAuthInvoke<'a> {
    MockAuthInvoke {
        contract,
        fn_name,
        args,
        sub_invokes,
    }
}

fn signed(
    env: &Env,
    account: &Address,
    key: &Signer,
    invoke: &MockAuthInvoke,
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
    let payload = env
        .crypto()
        .sha256(&Bytes::from_slice(env, &preimage))
        .to_array();
    let signature = key.key.sign_deterministic(&payload, b"").unwrap().encode();
    credentials.signature = ScVal::Bytes(ScBytes(signature.to_vec().try_into().unwrap()));
    entry
}

fn tampered(mut entry: SorobanAuthorizationEntry) -> SorobanAuthorizationEntry {
    let SorobanCredentials::Address(credentials) = &mut entry.credentials else {
        panic!("address credentials");
    };
    let ScVal::Bytes(signature) = &mut credentials.signature else {
        panic!("signature bytes");
    };
    let mut bytes = signature.to_vec();
    bytes[100] ^= 1;
    *signature = ScBytes(bytes.try_into().unwrap());
    entry
}

#[test]
fn an_ml_dsa_account_lends_and_borrows_with_real_signatures_and_nothing_else_passes() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let lender = signer(env, 1);
    let borrower = signer(env, 2);
    let stranger = signer(env, 3);
    let usdc = TokenClient::new(env, &fixture.usdc);
    let eurc = TokenClient::new(env, &fixture.eurc);
    StellarAssetClient::new(env, &fixture.usdc).mint(&lender.address, &(K + BOND));
    StellarAssetClient::new(env, &fixture.usdc).mint(&borrower.address, &(BOND + 10 * UNIT));
    StellarAssetClient::new(env, &fixture.eurc).mint(&borrower.address, &COLLATERAL);

    let auction = fixture.client.address.clone();
    let locker = fixture.locker.address.clone();
    let id = fixture.in_commit_phase();
    let offer_seal = fixture.seal(id, &lender.address, Side::Offer, 400, 1);
    let offer_args: Vec<Val> = (
        id,
        lender.address.clone(),
        K,
        offer_seal.clone(),
        None::<Bytes>,
    )
        .into_val(env);
    let offer_cash = [call(
        &fixture.usdc,
        "transfer",
        (lender.address.clone(), auction.clone(), K + BOND).into_val(env),
        &[],
    )];
    let commit = call(&auction, "commit_offer", offer_args.clone(), &offer_cash);
    let without_cash = call(&auction, "commit_offer", offer_args, &[]);
    let smaller_args: Vec<Val> = (
        id,
        lender.address.clone(),
        K - 1,
        offer_seal.clone(),
        None::<Bytes>,
    )
        .into_val(env);
    let smaller_cash = [call(
        &fixture.usdc,
        "transfer",
        (lender.address.clone(), auction.clone(), K - 1 + 5 * UNIT).into_val(env),
        &[],
    )];
    let smaller = call(&auction, "commit_offer", smaller_args, &smaller_cash);

    let offer = |entry: SorobanAuthorizationEntry| {
        env.set_auths(&[entry]);
        fixture
            .client
            .try_commit_offer(&id, &lender.address, &K, &offer_seal, &None)
    };
    assert!(offer(signed(env, &lender.address, &stranger, &commit)).is_err());
    assert!(offer(tampered(signed(env, &lender.address, &lender, &commit))).is_err());
    assert!(offer(signed(env, &lender.address, &lender, &smaller)).is_err());
    assert!(offer(signed(env, &lender.address, &lender, &without_cash)).is_err());
    assert_eq!(usdc.balance(&lender.address), K + BOND);

    let entry = signed(env, &lender.address, &lender, &commit);
    env.cost_estimate().budget().reset_default();
    let offer_id = offer(entry.clone()).unwrap().unwrap();
    let with_ml_dsa = env.cost_estimate().budget().cpu_instruction_cost();
    assert_eq!(usdc.balance(&lender.address), 0);
    fixture.sign_all();
    StellarAssetClient::new(env, &fixture.usdc).mint(&lender.address, &(K + BOND));
    assert!(offer(entry).is_err());
    assert_eq!(usdc.balance(&lender.address), K + BOND);

    fixture.sign_all();
    let other = fixture.funded(2 * K, 0);
    let seal = fixture.seal(id, &other, Side::Offer, 900, 1);
    env.cost_estimate().budget().reset_default();
    let mocked = fixture.client.commit_offer(&id, &other, &K, &seal, &None);
    let without = env.cost_estimate().budget().cpu_instruction_cost();
    assert!(with_ml_dsa > without && with_ml_dsa - without < 8_000_000);

    let bid_seal = fixture.seal(id, &borrower.address, Side::Bid, 400, 1);
    let bid_args: Vec<Val> = (
        id,
        borrower.address.clone(),
        K,
        COLLATERAL,
        bid_seal.clone(),
        None::<Bytes>,
    )
        .into_val(env);
    let bid_moves = [
        call(
            &fixture.eurc,
            "transfer",
            (borrower.address.clone(), locker.clone(), COLLATERAL).into_val(env),
            &[],
        ),
        call(
            &fixture.usdc,
            "transfer",
            (borrower.address.clone(), auction.clone(), BOND).into_val(env),
            &[],
        ),
    ];
    let bid = call(&auction, "commit_bid", bid_args, &bid_moves);
    env.set_auths(&[signed(env, &borrower.address, &borrower, &bid)]);
    let bid_id =
        fixture
            .client
            .commit_bid(&id, &borrower.address, &K, &COLLATERAL, &bid_seal, &None);
    assert_eq!(eurc.balance(&locker), COLLATERAL);

    fixture.in_reveal_phase();
    fixture.reveal(id, &offer_id, 400);
    fixture.reveal(id, &bid_id, 400);
    fixture.reveal(id, &mocked, 900);
    fixture.after_reveal();
    fixture.client.clear(&id);
    fixture.client.settle(&id, &offer_id);
    fixture.client.settle(&id, &bid_id);
    assert_eq!(fixture.claims_of(id, &lender.address), LOAN_FACE);

    let repay_args: Vec<Val> = (
        id,
        borrower.address.clone(),
        borrower.address.clone(),
        LOAN_DEBT,
    )
        .into_val(env);
    let repay_cash = [call(
        &fixture.usdc,
        "transfer",
        (borrower.address.clone(), locker.clone(), LOAN_DEBT).into_val(env),
        &[],
    )];
    let repay = call(&locker, "repay", repay_args, &repay_cash);
    env.set_auths(&[signed(env, &borrower.address, &lender, &repay)]);
    assert!(fixture
        .locker
        .try_repay(&id, &borrower.address, &borrower.address, &LOAN_DEBT)
        .is_err());
    env.set_auths(&[signed(env, &borrower.address, &borrower, &repay)]);
    fixture
        .locker
        .repay(&id, &borrower.address, &borrower.address, &LOAN_DEBT);
    assert_eq!(eurc.balance(&borrower.address), COLLATERAL);

    fixture.set_time(WINDOW_END);
    let claim_token = fixture.locker.series(&id).claim_token;
    let burn = [call(
        &claim_token,
        "burn",
        (lender.address.clone(), LOAN_FACE).into_val(env),
        &[],
    )];
    let redeem = call(
        &locker,
        "redeem",
        (id, lender.address.clone(), LOAN_FACE).into_val(env),
        &burn,
    );
    env.set_auths(&[signed(env, &lender.address, &lender, &redeem)]);
    assert_eq!(
        fixture.locker.redeem(&id, &lender.address, &LOAN_FACE),
        LOAN_FACE
    );
    assert_eq!(usdc.balance(&lender.address), K + BOND + LOAN_FACE + BOND);
}
