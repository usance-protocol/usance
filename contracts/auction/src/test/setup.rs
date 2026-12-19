use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{Address as _, Ledger as _, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, Val, Vec,
};
use usance_interfaces::oracle::{OracleError, Price, PriceOracle};

use crate::{commitment::commitment, AuctionConfig, AuctionContract, AuctionContractClient, Side};

pub const START: u64 = 1_800_000_000;
pub const HOUR: u64 = 3_600;
pub const UNIT: i128 = 10_000_000;
pub const EUR_USD: i128 = 108_000_000_000_000;

#[contracttype]
enum MockKey {
    Price,
    Failing,
}

#[contract]
pub struct MockOracle;

#[contractimpl]
impl MockOracle {
    pub fn set_price(env: Env, value: i128) {
        env.storage().instance().set(&MockKey::Price, &value);
    }

    pub fn set_failing(env: Env, failing: bool) {
        env.storage().instance().set(&MockKey::Failing, &failing);
    }
}

#[contractimpl]
impl PriceOracle for MockOracle {
    fn price(env: Env, _base: Address, _quote: Address) -> Result<Price, OracleError> {
        if env
            .storage()
            .instance()
            .get(&MockKey::Failing)
            .unwrap_or(false)
        {
            return Err(OracleError::Stale);
        }
        Ok(Price {
            value: env.storage().instance().get(&MockKey::Price).unwrap_or(0),
            decimals: 14,
        })
    }
}

pub struct Fixture {
    pub env: Env,
    pub client: AuctionContractClient<'static>,
    pub oracle: MockOracleClient<'static>,
    pub admin: Address,
    pub guardian: Address,
    pub usdc: Address,
    pub eurc: Address,
}

impl Fixture {
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(START);
        let admin = Address::generate(&env);
        let guardian = Address::generate(&env);
        let issuer = Address::generate(&env);
        let usdc = env
            .register_stellar_asset_contract_v2(issuer.clone())
            .address();
        let eurc = env.register_stellar_asset_contract_v2(issuer).address();
        let oracle = MockOracleClient::new(&env, &env.register(MockOracle, ()));
        oracle.set_price(&EUR_USD);
        let id = env.register(AuctionContract, (admin.clone(), guardian.clone()));
        let client = AuctionContractClient::new(&env, &id);
        Self {
            env,
            client,
            oracle,
            admin,
            guardian,
            usdc,
            eurc,
        }
    }

    pub fn config(&self) -> AuctionConfig {
        AuctionConfig {
            purchase_token: self.usdc.clone(),
            collateral_token: self.eurc.clone(),
            oracle: self.oracle.address.clone(),
            term_days: 28,
            commit_start: START + HOUR,
            commit_end: START + 21 * HOUR,
            reveal_end: START + 25 * HOUR,
            rate_cap_ticks: 5_000,
            min_funding: 1_000 * UNIT,
            min_order: 100 * UNIT,
            bond_bps: 50,
            initial_margin_bps: 10_500,
        }
    }

    pub fn sign_only(&self, signer: &Address, fn_name: &str, args: Vec<Val>) {
        self.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke {
                contract: &self.client.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    }

    pub fn sign_all(&self) {
        self.env.mock_all_auths();
    }

    pub fn set_time(&self, timestamp: u64) {
        self.env.ledger().set_timestamp(timestamp);
    }

    pub fn in_commit_phase(&self) -> u32 {
        let id = self.client.create_auction(&self.config());
        self.set_time(START + HOUR);
        id
    }

    pub fn funded(&self, usdc: i128, eurc: i128) -> Address {
        let account = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.usdc).mint(&account, &usdc);
        StellarAssetClient::new(&self.env, &self.eurc).mint(&account, &eurc);
        account
    }

    pub fn usdc_of(&self, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.usdc).balance(account)
    }

    pub fn eurc_of(&self, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.eurc).balance(account)
    }

    pub fn sealed(&self) -> BytesN<32> {
        BytesN::from_array(&self.env, &[7; 32])
    }

    pub fn salt(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }

    pub fn seal(&self, id: u32, owner: &Address, side: Side, tick: u32, salt: u8) -> BytesN<32> {
        let salt = self.salt(salt);
        self.env.as_contract(&self.client.address, || {
            commitment(&self.env, id, owner, side, tick, &salt)
        })
    }

    pub fn offer(&self, id: u32, amount: i128, tick: u32) -> (Address, u32) {
        let lender = self.funded(2 * amount, 0);
        let sealed = self.seal(id, &lender, Side::Offer, tick, 1);
        let order_id = self.client.commit_offer(&id, &lender, &amount, &sealed);
        (lender, order_id)
    }

    pub fn bid(&self, id: u32, amount: i128, tick: u32) -> (Address, u32) {
        let collateral = amount * 12 / 10;
        let borrower = self.funded(amount, collateral);
        let sealed = self.seal(id, &borrower, Side::Bid, tick, 1);
        let order_id = self
            .client
            .commit_bid(&id, &borrower, &amount, &collateral, &sealed);
        (borrower, order_id)
    }

    pub fn in_reveal_phase(&self) {
        self.set_time(START + 21 * HOUR);
    }

    pub fn reveal(&self, id: u32, order_id: u32, tick: u32) {
        self.client.reveal(&id, &order_id, &tick, &self.salt(1));
    }

    pub fn after_reveal(&self) {
        self.set_time(START + 25 * HOUR);
    }
}
