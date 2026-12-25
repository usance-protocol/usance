use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{Address as _, BytesN as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Env, IntoVal, String, Symbol,
};
use usance_auction::{
    commitment::{commitment, Key},
    AuctionContract, AuctionContractClient, OrderKey, Schedule, Side, Terms, Window,
};
use usance_interfaces::{
    locker::LiquidationParams,
    oracle::{OracleError, Price, PriceOracle},
};
use usance_locker::{LockerContract, LockerContractClient};

use usance_interfaces::blend::{BlendPoolClient, Request, ReserveConfig};

use crate::{LendVault, LendVaultClient, VaultSetup};

mod pool {
    pub const WASM: &[u8] = include_bytes!("../../blend/pool.wasm");
}

#[soroban_sdk::contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReserveEmissionMetadata {
    pub res_index: u32,
    pub res_type: u32,
    pub share: u64,
}

fn call<T: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>>(
    env: &Env,
    contract: &Address,
    name: &str,
    args: soroban_sdk::Vec<soroban_sdk::Val>,
) -> T {
    env.invoke_contract(contract, &Symbol::new(env, name), args)
}

pub mod claim_wasm {
    soroban_sdk::contractimport!(
        file = "../../target/wasm32v1-none/release/usance_claim_token.wasm"
    );
}
mod comet {
    soroban_sdk::contractimport!(file = "blend/comet.wasm");
}
mod emitter {
    soroban_sdk::contractimport!(file = "blend/emitter.wasm");
}
mod backstop {
    soroban_sdk::contractimport!(file = "blend/backstop.wasm");
}
mod factory {
    pub const WASM: &[u8] = include_bytes!("../../blend/pool_factory.wasm");

    #[soroban_sdk::contracttype]
    #[derive(Clone, Debug, Eq, PartialEq)]
    pub struct PoolInitMeta {
        pub backstop: soroban_sdk::Address,
        pub blnd_id: soroban_sdk::Address,
        pub pool_hash: soroban_sdk::BytesN<32>,
    }
}
mod oracle {
    soroban_sdk::contractimport!(file = "blend/oracle_mock.wasm");
}

pub const S7: i128 = 10_000_000;
pub const UNIT: i128 = S7;
pub const HOUR: u64 = 3_600;
pub const DAY: u64 = 24 * HOUR;
pub const CAP: i128 = 10_000_000 * UNIT;
pub const EUR_USD: i128 = 108_000_000_000_000;
pub const TERM_DAYS: u32 = 7;

#[contracttype]
enum PriceKey {
    Value,
}

#[contract]
pub struct FixedPrice;

#[contractimpl]
impl FixedPrice {
    pub fn set_price(env: Env, value: i128) {
        env.storage().instance().set(&PriceKey::Value, &value);
    }
}

#[contractimpl]
impl PriceOracle for FixedPrice {
    fn price(env: Env, _base: Address, _quote: Address) -> Result<Price, OracleError> {
        Ok(Price {
            value: env.storage().instance().get(&PriceKey::Value).unwrap_or(0),
            decimals: 14,
        })
    }
}

pub struct Fixture {
    pub env: Env,
    pub vault: LendVaultClient<'static>,
    pub auction: AuctionContractClient<'static>,
    pub locker: LockerContractClient<'static>,
    pub pool: BlendPoolClient<'static>,
    pub guardian: Address,
    pub usdc: Address,
    pub eurc: Address,
    pub xlm: Address,
    pub blnd: Address,
    pub schedule_id: u32,
    pub start: u64,
}

impl Fixture {
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.cost_estimate().budget().reset_unlimited();
        env.ledger().set_timestamp(1_441_065_600);
        env.ledger().set_min_temp_entry_ttl(500_000);
        env.ledger().set_min_persistent_entry_ttl(500_000);
        env.ledger().set_max_entry_ttl(9_999_999);

        let bombadil = Address::generate(&env);
        let frodo = Address::generate(&env);
        let admin = Address::generate(&env);
        let guardian = Address::generate(&env);
        let blnd = sac(&env, &bombadil);
        let usdc = sac(&env, &bombadil);
        let xlm = sac(&env, &bombadil);
        let eurc = sac(&env, &bombadil);

        let lp = Address::generate(&env);
        env.register_at(&lp, comet::WASM, ());
        let lp_client = comet::Client::new(&env, &lp);
        mint(&env, &blnd, &bombadil, 1_000 * S7);
        mint(&env, &usdc, &bombadil, 25 * S7);
        lp_client.init(
            &bombadil,
            &vec![&env, blnd.clone(), usdc.clone()],
            &vec![&env, 8_000_000, 2_000_000],
            &vec![&env, 1_000 * S7, 25 * S7],
            &30_000,
        );

        let backstop_id = Address::generate(&env);
        let factory_id = Address::generate(&env);
        let emitter_id = env.register(emitter::WASM, ());
        let emitter = emitter::Client::new(&env, &emitter_id);
        StellarAssetClient::new(&env, &blnd).set_admin(&emitter_id);
        emitter.initialize(&blnd, &backstop_id, &lp);
        env.register_at(
            &backstop_id,
            backstop::WASM,
            (
                lp.clone(),
                emitter_id.clone(),
                blnd.clone(),
                usdc.clone(),
                factory_id.clone(),
                vec![
                    &env,
                    (bombadil.clone(), 10_000_000 * S7),
                    (frodo.clone(), 30_000_000 * S7),
                ],
            ),
        );
        let backstop = backstop::Client::new(&env, &backstop_id);
        let pool_hash = env.deployer().upload_contract_wasm(pool::WASM);
        env.register_at(
            &factory_id,
            factory::WASM,
            (factory::PoolInitMeta {
                backstop: backstop_id.clone(),
                blnd_id: blnd.clone(),
                pool_hash,
            },),
        );
        backstop.drop();
        backstop.distribute();

        let oracle_id = Address::generate(&env);
        env.register_at(&oracle_id, oracle::WASM, ());
        let prices = oracle::Client::new(&env, &oracle_id);
        prices.set_data(
            &bombadil,
            &oracle::Asset::Other(Symbol::new(&env, "USD")),
            &vec![
                &env,
                oracle::Asset::Stellar(usdc.clone()),
                oracle::Asset::Stellar(xlm.clone()),
            ],
            &7,
            &300,
        );
        prices.set_price_stable(&vec![&env, S7, S7 / 10]);
        jump(&env, 7 * DAY);

        mint(&env, &usdc, &frodo, 2_600_000 * S7);
        mint(&env, &blnd, &frodo, 70_000_000 * S7);
        lp_client.join_pool(
            &(10_000_000 * S7),
            &vec![&env, 110_000_000 * S7, 2_600_000 * S7],
            &frodo,
        );

        let pool_id: Address = call(
            &env,
            &factory_id,
            "deploy",
            (
                bombadil.clone(),
                String::from_str(&env, "Usance"),
                BytesN::<32>::random(&env),
                oracle_id.clone(),
                1_000_000u32,
                6u32,
                S7,
            )
                .into_val(&env),
        );
        let pool = BlendPoolClient::new(&env, &pool_id);
        call::<()>(
            &env,
            &pool_id,
            "queue_set_reserve",
            (usdc.clone(), reserve(8_500_000, 9_000_000, 9_500_000)).into_val(&env),
        );
        let usdc_index: u32 = call(
            &env,
            &pool_id,
            "set_reserve",
            (usdc.clone(),).into_val(&env),
        );
        call::<()>(
            &env,
            &pool_id,
            "queue_set_reserve",
            (xlm.clone(), reserve(5_000_000, 7_500_000, 7_500_000)).into_val(&env),
        );
        call::<u32>(&env, &pool_id, "set_reserve", (xlm.clone(),).into_val(&env));
        let emissions = vec![
            &env,
            ReserveEmissionMetadata {
                res_index: usdc_index,
                res_type: 1,
                share: 10_000_000,
            },
        ];
        call::<()>(
            &env,
            &pool_id,
            "set_emissions_config",
            (emissions,).into_val(&env),
        );
        backstop.deposit(&frodo, &pool_id, &(50_000 * S7));
        backstop.add_reward(&pool_id, &None);
        call::<()>(&env, &pool_id, "set_status", (3u32,).into_val(&env));
        call::<u32>(&env, &pool_id, "update_status", ().into_val(&env));
        emitter.distribute();
        backstop.distribute();
        call::<i128>(&env, &pool_id, "gulp_emissions", ().into_val(&env));
        jump(&env, 60);

        let price = env.register(FixedPrice, ());
        FixedPriceClient::new(&env, &price).set_price(&EUR_USD);
        let auction_id = env.register(
            AuctionContract,
            (admin.clone(), guardian.clone(), price.clone()),
        );
        let auction = AuctionContractClient::new(&env, &auction_id);
        let claim_hash = env.deployer().upload_contract_wasm(claim_wasm::WASM);
        let locker_id = env.register(
            LockerContract,
            (
                admin.clone(),
                guardian.clone(),
                auction_id.clone(),
                claim_hash,
            ),
        );
        auction.set_locker(&locker_id);
        let locker = LockerContractClient::new(&env, &locker_id);
        auction.set_market(&terms(&usdc, &eurc));
        let start = env.ledger().timestamp() + DAY;
        let schedule_id = auction.add_schedule(&Schedule {
            purchase_token: usdc.clone(),
            collateral_token: eurc.clone(),
            term_days: TERM_DAYS,
            first: Window {
                commit_start: start,
                commit_end: start + 20 * HOUR,
                reveal_end: start + DAY,
            },
            every: DAY,
            open_ahead: HOUR,
            slots: 30,
        });

        let vault_id = env.register(
            LendVault,
            (
                admin.clone(),
                guardian.clone(),
                VaultSetup {
                    auction: auction_id.clone(),
                    pool: pool_id.clone(),
                    asset: usdc.clone(),
                    blnd: blnd.clone(),
                    cap: CAP,
                },
            ),
        );
        let vault = LendVaultClient::new(&env, &vault_id);

        let fixture = Self {
            env,
            vault,
            auction,
            locker,
            pool,
            guardian,
            usdc,
            eurc,
            xlm,
            blnd,
            schedule_id,
            start,
        };
        fixture.blend_borrower(500_000 * UNIT, 200_000 * UNIT);
        fixture
    }

    pub fn blend_borrower(&self, supply: i128, borrow: i128) -> Address {
        let whale = Address::generate(&self.env);
        mint(&self.env, &self.usdc, &whale, supply);
        mint(&self.env, &self.xlm, &whale, 100 * borrow);
        let mut requests = vec![&self.env];
        if supply > 0 {
            requests.push_back(Request {
                request_type: 0,
                address: self.usdc.clone(),
                amount: supply,
            });
        }
        requests.push_back(Request {
            request_type: 2,
            address: self.xlm.clone(),
            amount: 100 * borrow,
        });
        requests.push_back(Request {
            request_type: 4,
            address: self.usdc.clone(),
            amount: borrow,
        });
        self.pool.submit(&whale, &whale, &whale, &requests);
        whale
    }

    pub fn lender(&self, usdc: i128) -> Address {
        let lender = Address::generate(&self.env);
        mint(&self.env, &self.usdc, &lender, usdc);
        lender
    }

    pub fn borrower(&self, usdc: i128, eurc: i128) -> Address {
        let borrower = Address::generate(&self.env);
        mint(&self.env, &self.usdc, &borrower, usdc);
        mint(&self.env, &self.eurc, &borrower, eurc);
        borrower
    }

    pub fn usdc_of(&self, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.usdc).balance(account)
    }

    pub fn blnd_of(&self, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.blnd).balance(account)
    }

    pub fn vault_order(&self, commitment: &BytesN<32>) -> OrderKey {
        OrderKey {
            owner: self.vault.address.clone(),
            commitment: commitment.clone(),
        }
    }

    pub fn salt(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }

    pub fn seal_slot(
        &self,
        slot: u32,
        owner: &Address,
        side: Side,
        tick: u32,
        salt: u8,
    ) -> BytesN<32> {
        self.seal(Key::Slot(self.schedule_id, slot), owner, side, tick, salt)
    }

    pub fn seal(&self, key: Key, owner: &Address, side: Side, tick: u32, salt: u8) -> BytesN<32> {
        let salt = self.salt(salt);
        self.env.as_contract(&self.auction.address, || {
            commitment(&self.env, key, owner, side, tick, &salt)
        })
    }

    pub fn slot_start(&self, slot: u32) -> u64 {
        self.start + u64::from(slot) * DAY
    }

    pub fn open(&self, slot: u32) -> u32 {
        self.set_time(self.slot_start(slot) - HOUR);
        let id = self.auction.open_scheduled(&self.schedule_id, &slot);
        self.set_time(self.slot_start(slot));
        id
    }

    pub fn to_reveal(&self, slot: u32) {
        self.set_time(self.slot_start(slot) + 20 * HOUR);
    }

    pub fn to_clear(&self, slot: u32) {
        self.set_time(self.slot_start(slot) + DAY);
    }

    pub fn maturity(&self, slot: u32) -> u64 {
        self.slot_start(slot) + DAY + u64::from(TERM_DAYS) * DAY
    }

    pub fn set_time(&self, timestamp: u64) {
        jump(
            &self.env,
            timestamp.saturating_sub(self.env.ledger().timestamp()),
        );
    }
}

fn sac(env: &Env, admin: &Address) -> Address {
    env.register_stellar_asset_contract_v2(admin.clone())
        .address()
}

pub fn mint(env: &Env, token: &Address, to: &Address, amount: i128) {
    StellarAssetClient::new(env, token).mint(to, &amount);
}

pub fn jump(env: &Env, seconds: u64) {
    let ledgers = u32::try_from(seconds / 5).unwrap_or(u32::MAX);
    env.ledger().with_mut(|info| {
        info.timestamp += seconds;
        info.sequence_number = info.sequence_number.saturating_add(ledgers);
    });
}

fn reserve(util: u32, c_factor: u32, l_factor: u32) -> ReserveConfig {
    ReserveConfig {
        decimals: 7,
        c_factor,
        l_factor,
        util,
        max_util: 9_500_000,
        r_base: 100_000,
        r_one: 500_000,
        r_two: 5_000_000,
        r_three: 1_5000000,
        reactivity: 20,
        index: 0,
        supply_cap: 1_000_000_000_000_000_000,
        enabled: true,
    }
}

pub fn terms(usdc: &Address, eurc: &Address) -> Terms {
    Terms {
        purchase_token: usdc.clone(),
        collateral_token: eurc.clone(),
        term_days: TERM_DAYS,
        rate_cap_ticks: 5_000,
        min_funding: 100 * UNIT,
        min_order: 10 * UNIT,
        bond_bps: 50,
        initial_margin_bps: 10_500,
        maintenance_margin_bps: 10_250,
        servicing_fee_bps: 30,
        repurchase_window: DAY,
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
