use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{
        Address as _, IssuerFlags, Ledger as _, MockAuth, MockAuthInvoke, StellarAssetIssuer,
    },
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, Val, Vec,
};
use usance_interfaces::locker::LiquidationParams;
use usance_interfaces::oracle::{OracleError, Price, PriceOracle};
use usance_locker::{LockerContract, LockerContractClient};

use crate::{
    commitment::{commitment, Key},
    AuctionConfig, AuctionContract, AuctionContractClient, Error, OrderKey, Origin, Side, Terms,
    Window,
};

pub mod claim_wasm {
    soroban_sdk::contractimport!(
        file = "../../target/wasm32v1-none/release/usance_claim_token.wasm"
    );
}

pub const START: u64 = 1_800_000_000;
pub const HOUR: u64 = 3_600;
pub const MATURITY: u64 = START + 25 * HOUR + 28 * 24 * HOUR;
pub const WINDOW_END: u64 = MATURITY + 24 * HOUR;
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
            return Err(OracleError::Unavailable);
        }
        Ok(Price {
            value: env.storage().instance().get(&MockKey::Price).unwrap_or(0),
            decimals: 14,
        })
    }
}

// One settled loan: 1,000 USDC lent at 4.00% for 28 days against 1,200 EURC.
pub struct Loan {
    pub id: u32,
    pub lender: Address,
    pub borrower: Address,
}

pub const LOAN_FACE: i128 = 10_031_111_111;
pub const LOAN_DEBT: i128 = 10_031_111_112;

pub struct Fixture {
    pub env: Env,
    pub client: AuctionContractClient<'static>,
    pub locker: LockerContractClient<'static>,
    pub oracle: MockOracleClient<'static>,
    pub admin: Address,
    pub guardian: Address,
    pub usdc: Address,
    pub eurc: Address,
    pub eurc_issuer: StellarAssetIssuer,
}

impl Fixture {
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(START);
        let admin = Address::generate(&env);
        let guardian = Address::generate(&env);
        let issuer = Address::generate(&env);
        let usdc = env.register_stellar_asset_contract_v2(issuer.clone());
        usdc.issuer().set_flag(IssuerFlags::RevocableFlag);
        let usdc = usdc.address();
        let eurc = env.register_stellar_asset_contract_v2(Address::generate(&env));
        let eurc_issuer = eurc.issuer();
        eurc_issuer.set_flag(IssuerFlags::RevocableFlag);
        eurc_issuer.set_flag(IssuerFlags::ClawbackEnabledFlag);
        let eurc = eurc.address();
        let oracle = MockOracleClient::new(&env, &env.register(MockOracle, ()));
        oracle.set_price(&EUR_USD);
        let id = env.register(
            AuctionContract,
            (admin.clone(), guardian.clone(), oracle.address.clone()),
        );
        let client = AuctionContractClient::new(&env, &id);
        let claim_wasm = env.deployer().upload_contract_wasm(claim_wasm::WASM);
        let locker_id = env.register(
            LockerContract,
            (admin.clone(), guardian.clone(), id.clone(), claim_wasm),
        );
        let locker = LockerContractClient::new(&env, &locker_id);
        client.set_locker(&locker_id);
        Self {
            env,
            client,
            locker,
            oracle,
            admin,
            guardian,
            usdc,
            eurc,
            eurc_issuer,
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
            maintenance_margin_bps: 10_250,
            servicing_fee_bps: 30,
            repurchase_window: 24 * HOUR,
            liquidation: LiquidationParams {
                buf_bps: 12_000,
                cut_bps: 9_900,
                step: 60,
                tail: 3_600,
                cusp_bps: 6_000,
                penalty_bps: 500,
                starter_share_bps: 2_000,
                dust: 50 * UNIT,
                cap: 100_000 * UNIT,
            },
        }
    }

    pub fn create(&self, config: &AuctionConfig) -> u32 {
        let (terms, window) = split(config);
        self.client.create_auction(&terms, &window)
    }

    pub fn try_create(
        &self,
        config: &AuctionConfig,
    ) -> Result<Result<u32, soroban_sdk::ConversionError>, Result<Error, soroban_sdk::InvokeError>>
    {
        let (terms, window) = split(config);
        self.client.try_create_auction(&terms, &window)
    }

    pub fn sign_only(&self, signer: &Address, fn_name: &str, args: Vec<Val>) {
        self.sign_only_at(&self.client.address, signer, fn_name, args);
    }

    pub fn sign_only_at(
        &self,
        contract: &Address,
        signer: &Address,
        fn_name: &str,
        args: Vec<Val>,
    ) {
        self.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke {
                contract,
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
        let id = self.create(&self.config());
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

    pub fn freeze(&self, token: &Address, account: &Address, frozen: bool) {
        StellarAssetClient::new(&self.env, token).set_authorized(account, &!frozen);
    }

    pub fn claw_back(&self, account: &Address, amount: i128) {
        StellarAssetClient::new(&self.env, &self.eurc).clawback(account, &amount);
    }

    pub fn claims_of(&self, id: u32, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.locker.series(&id).claim_token).balance(account)
    }

    pub fn sealed(&self) -> BytesN<32> {
        BytesN::from_array(&self.env, &[7; 32])
    }

    pub fn salt(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }

    pub fn seal(&self, id: u32, owner: &Address, side: Side, tick: u32, salt: u8) -> BytesN<32> {
        let salt = self.salt(salt);
        let key = match self.client.auction(&id).origin {
            Origin::Single => Key::Auction(id),
            Origin::Slot(schedule_id, slot) => Key::Slot(schedule_id, slot),
        };
        self.env.as_contract(&self.client.address, || {
            commitment(&self.env, key, owner, side, tick, &salt)
        })
    }

    pub fn offer(&self, id: u32, amount: i128, tick: u32) -> (Address, OrderKey) {
        let lender = self.funded(2 * amount, 0);
        let sealed = self.seal(id, &lender, Side::Offer, tick, 1);
        let order_id = self
            .client
            .commit_offer(&id, &lender, &amount, &sealed, &None);
        (lender, order_id)
    }

    pub fn bid(&self, id: u32, amount: i128, tick: u32) -> (Address, OrderKey) {
        let collateral = amount * 12 / 10;
        let borrower = self.funded(amount, collateral);
        let sealed = self.seal(id, &borrower, Side::Bid, tick, 1);
        let order_id = self
            .client
            .commit_bid(&id, &borrower, &amount, &collateral, &sealed, &None);
        (borrower, order_id)
    }

    pub fn loan(&self) -> Loan {
        let id = self.in_commit_phase();
        let (lender, offer) = self.offer(id, 1_000 * UNIT, 400);
        let (borrower, bid) = self.bid(id, 1_000 * UNIT, 400);
        self.in_reveal_phase();
        self.reveal(id, &offer, 400);
        self.reveal(id, &bid, 400);
        self.after_reveal();
        self.client.clear(&id);
        self.client.settle(&id, &offer);
        self.client.settle(&id, &bid);
        Loan {
            id,
            lender,
            borrower,
        }
    }

    pub fn in_reveal_phase(&self) {
        self.set_time(START + 21 * HOUR);
    }

    pub fn reveal(&self, id: u32, key: &OrderKey, tick: u32) {
        self.client.reveal(&id, key, &tick, &self.salt(1));
    }

    pub fn after_reveal(&self) {
        self.set_time(START + 25 * HOUR);
    }
}

pub fn split(config: &AuctionConfig) -> (Terms, Window) {
    (
        Terms {
            purchase_token: config.purchase_token.clone(),
            collateral_token: config.collateral_token.clone(),
            term_days: config.term_days,
            rate_cap_ticks: config.rate_cap_ticks,
            min_funding: config.min_funding,
            min_order: config.min_order,
            bond_bps: config.bond_bps,
            initial_margin_bps: config.initial_margin_bps,
            maintenance_margin_bps: config.maintenance_margin_bps,
            servicing_fee_bps: config.servicing_fee_bps,
            repurchase_window: config.repurchase_window,
            liquidation: config.liquidation.clone(),
        },
        Window {
            commit_start: config.commit_start,
            commit_end: config.commit_end,
            reveal_end: config.reveal_end,
        },
    )
}
