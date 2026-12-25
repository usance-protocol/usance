use std::cell::{Cell, RefCell};
use std::collections::BTreeSet;
use std::fmt::Write as _;
use std::format;
use std::string::{String, ToString};

use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _};
use soroban_sdk::token::TokenClient;
use soroban_sdk::xdr::{self, Limits, ScAddress, ToXdr, WriteXdr};
use soroban_sdk::{Address, Bytes, Env, Symbol, Vec};
use usance_rate_feed::{Index, RateFeed, RateFeedClient};

use super::setup::{claim_wasm, split, Fixture, EUR_USD, HOUR, START, UNIT, WINDOW_END};
use crate::Schedule;

const FIXTURE: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../services/indexer/test/fixtures/lifecycle.json"
);
const STORAGE_FIXTURE: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../services/keeper/test/fixtures/storage.json"
);
const FIRST_LEDGER: u32 = 1_000;

const AUCTION_EVENTS: [&str; 19] = [
    "auction_created",
    "committed",
    "commit_cancelled",
    "revealed",
    "voided",
    "auction_cleared",
    "auction_failed",
    "refunded",
    "auction_cancelled",
    "reserve_withdrawn",
    "locker_set",
    "settled",
    "payment_held",
    "held_payment_withdrawn",
    "market_set",
    "market_paused",
    "schedule_added",
    "schedule_ended",
    "scheduled_auction_opened",
];
const LOCKER_EVENTS: [&str; 15] = [
    "series_opened",
    "obligation_opened",
    "claim_minted",
    "repaid",
    "collateral_added",
    "collateral_withdrawn",
    "redeemed",
    "sale_started",
    "sale_restarted",
    "sale_taken",
    "sale_closed",
    "sale_breaker_set",
    "payment_held",
    "held_payment_withdrawn",
    "reserve_withdrawn",
];
const CLAIM_EVENTS: [&str; 3] = ["mint", "transfer", "burn"];
const FEED_EVENTS: [&str; 1] = ["recorded"];

struct Recorded {
    ledger: u32,
    closed_at: u64,
    tx: u32,
    index: u32,
    contract: String,
    name: String,
    topics: std::vec::Vec<String>,
    data: String,
}

struct Recorder<'a> {
    env: &'a Env,
    ledger: Cell<u32>,
    tx: Cell<u32>,
    events: RefCell<std::vec::Vec<Recorded>>,
}

impl<'a> Recorder<'a> {
    fn new(env: &'a Env) -> Self {
        env.ledger().set_sequence_number(FIRST_LEDGER);
        Self {
            env,
            ledger: Cell::new(FIRST_LEDGER),
            tx: Cell::new(0),
            events: RefCell::new(std::vec::Vec::new()),
        }
    }

    fn next_ledger(&self) {
        let ledger = self.ledger.get() + 1;
        self.ledger.set(ledger);
        self.tx.set(0);
        self.env.ledger().set_sequence_number(ledger);
    }

    fn take(&self) {
        let tx = self.tx.get();
        self.tx.set(tx + 1);
        let mut events = self.events.borrow_mut();
        for (index, event) in self.env.events().all().events().iter().enumerate() {
            let xdr::ContractEventBody::V0(body) = &event.body;
            let contract = match &event.contract_id {
                Some(id) => hex(&id.0 .0),
                None => panic!("contract event without a contract"),
            };
            let name = match body.topics.first() {
                Some(xdr::ScVal::Symbol(symbol)) => symbol.to_string(),
                _ => panic!("event without a name topic"),
            };
            events.push(Recorded {
                ledger: self.ledger.get(),
                closed_at: self.env.ledger().timestamp(),
                tx,
                index: index as u32,
                contract,
                name,
                topics: body.topics.iter().map(scval_hex).collect(),
                data: scval_hex(&body.data),
            });
        }
    }

    fn call<T>(&self, run: impl FnOnce() -> T) -> T {
        let out = run();
        self.take();
        out
    }
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut out, byte| {
        let _ = write!(out, "{byte:02x}");
        out
    })
}

fn scval_hex(value: &xdr::ScVal) -> String {
    hex(&WriteXdr::to_xdr(value, Limits::none()).expect("an event value encodes"))
}

fn bytes_hex(bytes: &Bytes) -> String {
    hex(&bytes.iter().collect::<std::vec::Vec<u8>>())
}

fn contract_hex(address: &Address) -> String {
    match ScAddress::from(address) {
        ScAddress::Contract(id) => hex(&id.0 .0),
        _ => panic!("not a contract"),
    }
}

fn address_hex(env: &Env, address: &Address) -> String {
    bytes_hex(&address.clone().to_xdr(env))
}

fn storage_checkpoint(
    env: &Env,
    fixture: &Fixture,
    feed: &Address,
    name: &str,
    auctions: &[u32],
    recorded: &[u32],
) -> String {
    let (auction, locker) = (&fixture.client, &fixture.locker);
    let mut owners = std::vec![
        ("auction".to_string(), auction.address.clone()),
        ("locker".to_string(), locker.address.clone()),
        ("rateFeed".to_string(), feed.clone()),
    ];
    let mut views = std::vec::Vec::new();
    let mut series = std::vec::Vec::new();
    let mut sales = std::vec::Vec::new();
    for &id in auctions {
        let view = auction.auction(&id);
        views.push(format!(
            "{{ \"id\": {id}, \"status\": \"{:?}\", \"purchase\": \"{}\", \"collateral\": \"{}\", \"termDays\": {} }}",
            view.status,
            address_hex(env, &view.config.purchase_token),
            address_hex(env, &view.config.collateral_token),
            view.config.term_days
        ));
        if let Ok(Ok(open)) = locker.try_series(&id) {
            owners.push((format!("claim:{id}"), open.claim_token.clone()));
            series.push(format!(
                "{{ \"id\": {id}, \"claimToken\": \"{}\" }}",
                address_hex(env, &open.claim_token)
            ));
            for sale_id in 0..open.next_sale_id {
                if locker
                    .try_sale(&id, &sale_id)
                    .is_ok_and(|sale| sale.is_ok())
                {
                    sales.push(format!("{{ \"series\": {id}, \"sale\": {sale_id} }}"));
                }
            }
        }
    }
    let mut roles = std::vec::Vec::new();
    for (owner, members) in [
        (
            "auction",
            role_members(
                env,
                &auction.get_existing_roles(),
                |role, i| auction.get_role_member(role, &i),
                |role| auction.get_role_member_count(role),
            ),
        ),
        (
            "locker",
            role_members(
                env,
                &locker.get_existing_roles(),
                |role, i| locker.get_role_member(role, &i),
                |role| locker.get_role_member_count(role),
            ),
        ),
    ] {
        for (role, accounts) in members {
            roles.push(format!(
                "{{ \"owner\": \"{owner}\", \"role\": \"{role}\", \"accounts\": [{}] }}",
                accounts
                    .iter()
                    .map(|account| format!("\"{account}\""))
                    .collect::<std::vec::Vec<_>>()
                    .join(", ")
            ));
        }
    }
    let mut calendars = std::vec::Vec::new();
    let mut markets = std::vec::Vec::new();
    let mut schedule_id = 0;
    while let Ok(Ok(calendar)) = auction.try_schedule(&schedule_id) {
        let schedule = calendar.schedule;
        let opened_before = (0..schedule.slots)
            .filter(|slot| auction.opened(&schedule_id, slot).is_some())
            .map(|slot| slot + 1)
            .max()
            .unwrap_or(0);
        calendars.push(format!(
            "{{ \"id\": {schedule_id}, \"openedBefore\": {opened_before} }}"
        ));
        markets.push(format!(
            "{{ \"purchase\": \"{}\", \"collateral\": \"{}\", \"termDays\": {} }}",
            address_hex(env, &schedule.purchase_token),
            address_hex(env, &schedule.collateral_token),
            schedule.term_days
        ));
        schedule_id += 1;
    }
    let mut entries = std::vec::Vec::new();
    for (key, _) in env.to_ledger_snapshot().ledger_entries {
        let xdr::LedgerKey::ContractData(data) = *key else {
            continue;
        };
        let Some((owner, _)) = owners
            .iter()
            .find(|(_, address)| ScAddress::from(address) == data.contract)
        else {
            continue;
        };
        let durability = match data.durability {
            xdr::ContractDataDurability::Persistent => "persistent",
            xdr::ContractDataDurability::Temporary => "temporary",
        };
        entries.push(format!(
            "{{ \"owner\": \"{owner}\", \"durability\": \"{durability}\", \"key\": \"{}\" }}",
            scval_hex(&data.key)
        ));
    }
    entries.sort();
    let owners = owners
        .iter()
        .map(|(owner, address)| format!("\"{owner}\": \"{}\"", address_hex(env, address)))
        .collect::<std::vec::Vec<_>>();
    let recorded = recorded
        .iter()
        .map(ToString::to_string)
        .collect::<std::vec::Vec<_>>();
    let list = |items: &[String], indent: &str| {
        if items.is_empty() {
            return "[]".to_string();
        }
        format!(
            "[\n{indent}  {}\n{indent}]",
            items.join(&format!(",\n{indent}  "))
        )
    };
    format!(
        "    {{\n      \"name\": \"{name}\",\n      \"owners\": {{ {} }},\n      \"auctions\": {},\n      \"series\": {},\n      \"sales\": {},\n      \"recorded\": [{}],\n      \"roles\": {},\n      \"calendars\": {},\n      \"markets\": {},\n      \"entries\": {}\n    }}",
        owners.join(", "),
        list(&views, "      "),
        list(&series, "      "),
        list(&sales, "      "),
        recorded.join(", "),
        list(&roles, "      "),
        list(&calendars, "      "),
        list(&markets, "      "),
        list(&entries, "      ")
    )
}

fn role_members(
    env: &Env,
    roles: &Vec<Symbol>,
    member: impl Fn(&Symbol, u32) -> Address,
    count: impl Fn(&Symbol) -> u32,
) -> std::vec::Vec<(String, std::vec::Vec<String>)> {
    roles
        .iter()
        .map(|role| {
            let accounts = (0..count(&role))
                .map(|i| address_hex(env, &member(&role, i)))
                .collect();
            (role.to_string(), accounts)
        })
        .collect()
}

fn check_fixture(path: &str, json: &str, command: &str) {
    if std::env::var_os("USANCE_WRITE_FIXTURE").is_some() {
        if let Some(dir) = std::path::Path::new(path).parent() {
            std::fs::create_dir_all(dir).expect("the fixture folder can be made");
        }
        std::fs::write(path, json).expect("the fixture can be written");
    }
    let committed = std::fs::read_to_string(path).unwrap_or_default();
    assert!(committed == json, "{path} is out of date: run {command}");
}

struct State(std::vec::Vec<(String, String)>);

impl State {
    fn put(&mut self, key: String, value: Option<Bytes>) {
        let value = value.map_or_else(|| "missing".into(), |bytes| bytes_hex(&bytes));
        self.0.push((key, value));
    }
}

#[test]
fn the_indexer_fixture_records_every_market_event_and_the_state_it_leads_to() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let (auction, locker) = (&fixture.client, &fixture.locker);
    let rec = Recorder::new(env);
    rec.take();

    let cleared = rec.call(|| fixture.create(&fixture.config()));
    let liquidated = rec.call(|| fixture.create(&fixture.config()));
    let failed = rec.call(|| fixture.create(&fixture.config()));
    let cancelled = rec.call(|| fixture.create(&fixture.config()));
    let stuck = rec.call(|| fixture.create(&fixture.config()));
    let short = rec.call(|| fixture.create(&fixture.config()));
    let (terms, first) = split(&fixture.config());
    let (usdc, eurc, days) = (
        &terms.purchase_token,
        &terms.collateral_token,
        &terms.term_days,
    );
    rec.call(|| auction.set_market(&terms));
    let calendar = Schedule {
        purchase_token: usdc.clone(),
        collateral_token: eurc.clone(),
        term_days: *days,
        first,
        every: 7 * 24 * HOUR,
        open_ahead: HOUR,
        slots: 2,
    };
    let ended = rec.call(|| auction.add_schedule(&calendar));
    let scheduled = rec.call(|| auction.open_scheduled(&ended, &0));
    rec.call(|| auction.end_schedule(&ended, &fixture.guardian));
    let running = rec.call(|| auction.add_schedule(&calendar));
    rec.call(|| auction.pause_market(usdc, eurc, days, &fixture.guardian));
    let mut dearer = terms.clone();
    dearer.bond_bps = 60;
    rec.call(|| auction.set_market(&dearer));
    let feed = RateFeedClient::new(
        env,
        &env.register(
            RateFeed,
            (Index {
                auction: auction.address.clone(),
                purchase_token: fixture.usdc.clone(),
                collaterals: Vec::from_array(env, [fixture.eurc.clone()]),
                lookback: 30 * 24 * HOUR,
                weight_cap: 10_000 * UNIT,
                min_auctions: 1,
                min_volume: 0,
            },),
        ),
    );

    rec.next_ledger();
    fixture.set_time(START + HOUR);
    let (lender, lent) = rec.call(|| fixture.offer(cleared, 1_000 * UNIT, 400));
    let (dear, dear_offer) = rec.call(|| fixture.offer(cleared, 600 * UNIT, 450));
    let (_, withdrawn) = rec.call(|| fixture.offer(cleared, 500 * UNIT, 300));
    let (silent, silent_offer) = rec.call(|| fixture.offer(cleared, 200 * UNIT, 350));
    let (borrower, borrowed) = rec.call(|| fixture.bid(cleared, 1_000 * UNIT, 400));
    let (low, low_bid) = rec.call(|| fixture.bid(cleared, 400 * UNIT, 300));
    let (thin, thin_bid) = rec.call(|| fixture.bid(cleared, 500 * UNIT, 420));
    rec.next_ledger();
    rec.call(|| auction.cancel_commit(&cleared, &withdrawn));
    let (risk_lender, risk_offer) = rec.call(|| fixture.offer(liquidated, 1_000 * UNIT, 400));
    let (risky, risky_bid) = rec.call(|| fixture.bid(liquidated, 1_000 * UNIT, 400));
    let (lonely, lonely_offer) = rec.call(|| fixture.offer(failed, 300 * UNIT, 400));
    let (stranded, stranded_bid) = rec.call(|| fixture.bid(cancelled, 300 * UNIT, 400));
    let (stuck_lender, stuck_offer) = rec.call(|| fixture.offer(stuck, 1_000 * UNIT, 400));
    let (stuck_borrower, stuck_bid) = rec.call(|| fixture.bid(stuck, 1_000 * UNIT, 400));
    let (short_lender, short_offer) = rec.call(|| fixture.offer(short, 1_000 * UNIT, 400));
    let (short_borrower, short_bid) = rec.call(|| fixture.bid(short, 1_000 * UNIT, 400));
    rec.call(|| auction.cancel_auction(&cancelled, &fixture.guardian));
    let orders = [
        (cleared, lent.clone()),
        (cleared, dear_offer.clone()),
        (cleared, withdrawn.clone()),
        (cleared, silent_offer.clone()),
        (cleared, borrowed.clone()),
        (cleared, low_bid.clone()),
        (cleared, thin_bid.clone()),
        (liquidated, risk_offer.clone()),
        (liquidated, risky_bid.clone()),
        (failed, lonely_offer.clone()),
        (cancelled, stranded_bid.clone()),
        (stuck, stuck_offer.clone()),
        (stuck, stuck_bid.clone()),
        (short, short_offer.clone()),
        (short, short_bid.clone()),
    ];

    rec.next_ledger();
    fixture.in_reveal_phase();
    rec.call(|| fixture.reveal(cleared, &lent, 400));
    rec.call(|| fixture.reveal(cleared, &dear_offer, 450));
    rec.call(|| fixture.reveal(cleared, &borrowed, 400));
    rec.call(|| fixture.reveal(cleared, &low_bid, 300));
    fixture.oracle.set_price(&80_000_000_000_000);
    rec.call(|| fixture.reveal(cleared, &thin_bid, 420));
    fixture.oracle.set_price(&EUR_USD);
    rec.call(|| fixture.reveal(liquidated, &risk_offer, 400));
    rec.call(|| fixture.reveal(liquidated, &risky_bid, 400));
    rec.call(|| fixture.reveal(failed, &lonely_offer, 400));
    rec.call(|| fixture.reveal(stuck, &stuck_offer, 400));
    rec.call(|| fixture.reveal(stuck, &stuck_bid, 400));
    rec.call(|| fixture.reveal(short, &short_offer, 400));
    rec.call(|| fixture.reveal(short, &short_bid, 400));

    let all = [
        cleared, liquidated, failed, cancelled, stuck, short, scheduled,
    ];
    let before_clearing = storage_checkpoint(env, &fixture, &feed.address, "revealed", &all, &[]);

    rec.next_ledger();
    fixture.after_reveal();
    rec.call(|| auction.clear(&cleared));
    rec.call(|| auction.clear(&liquidated));
    rec.call(|| auction.clear(&failed));
    rec.call(|| auction.clear(&stuck));
    rec.call(|| auction.clear(&short));
    rec.call(|| feed.record(&cleared));
    rec.call(|| feed.record(&liquidated));

    rec.next_ledger();
    rec.call(|| auction.settle(&cleared, &lent));
    fixture.freeze(&fixture.usdc, &dear, true);
    rec.call(|| auction.settle(&cleared, &dear_offer));
    fixture.freeze(&fixture.usdc, &dear, false);
    rec.call(|| auction.settle(&cleared, &borrowed));
    rec.call(|| auction.settle(&cleared, &low_bid));
    rec.call(|| auction.refund(&cleared, &silent_offer));
    rec.call(|| auction.refund(&cleared, &thin_bid));
    rec.call(|| auction.settle(&liquidated, &risk_offer));
    rec.call(|| auction.settle(&liquidated, &risky_bid));
    rec.call(|| auction.refund(&failed, &lonely_offer));
    rec.call(|| auction.refund(&cancelled, &stranded_bid));
    rec.call(|| auction.settle(&stuck, &stuck_offer));
    rec.call(|| auction.settle(&stuck, &stuck_bid));
    rec.call(|| auction.settle(&short, &short_offer));
    rec.call(|| auction.settle(&short, &short_bid));
    rec.call(|| auction.withdraw_held(&fixture.usdc, &dear, &dear));

    rec.next_ledger();
    let claims = TokenClient::new(env, &locker.series(&cleared).claim_token);
    let holder = Address::generate(env);
    let face = claims.balance(&lender);
    rec.call(|| claims.transfer(&lender, &holder, &(face / 4)));
    let friend = fixture.funded(0, 150 * UNIT);
    rec.call(|| locker.add_collateral(&cleared, &borrower, &friend, &(100 * UNIT)));
    rec.call(|| locker.withdraw_collateral(&cleared, &borrower, &(50 * UNIT)));
    rec.call(|| locker.add_collateral(&stuck, &stuck_borrower, &friend, &(5 * UNIT)));
    rec.call(|| locker.repay(&cleared, &borrower, &borrower, &(400 * UNIT)));

    rec.next_ledger();
    fixture.oracle.set_price(&85_000_000_000_000);
    let starter = fixture.funded(0, 0);
    let sale = rec.call(|| locker.start_liquidation(&liquidated, &risky, &starter));
    let started = env.ledger().timestamp();
    let stuck_sale = rec.call(|| locker.start_liquidation(&stuck, &stuck_borrower, &starter));
    let buyer = fixture.funded(20_000 * UNIT, 0);
    rec.call(|| locker.take(&liquidated, &sale, &buyer, &(500 * UNIT), &i128::MAX));
    rec.call(|| locker.set_sale_breaker(&1, &fixture.guardian));
    rec.call(|| locker.set_sale_breaker(&0, &fixture.guardian));

    rec.next_ledger();
    fixture.set_time(started + 3_601);
    fixture.oracle.set_price(&84_000_000_000_000);
    rec.call(|| locker.restart_liquidation(&liquidated, &sale));
    rec.call(|| locker.restart_liquidation(&stuck, &stuck_sale));
    fixture.freeze(&fixture.usdc, &starter, true);
    rec.call(|| locker.take(&liquidated, &sale, &buyer, &i128::MAX, &i128::MAX));
    fixture.freeze(&fixture.usdc, &starter, false);
    rec.call(|| locker.withdraw_held(&fixture.usdc, &starter, &starter));
    fixture.oracle.set_price(&30_000_000_000_000);
    let short_sale = rec.call(|| locker.start_liquidation(&short, &short_borrower, &starter));
    rec.call(|| locker.take(&short, &short_sale, &buyer, &i128::MAX, &i128::MAX));
    fixture.oracle.set_price(&EUR_USD);
    let owed = locker.obligation(&cleared, &borrower).debt;
    let payer = fixture.funded(owed, 0);
    rec.call(|| locker.repay(&cleared, &borrower, &payer, &owed));

    rec.next_ledger();
    fixture.set_time(WINDOW_END);
    let treasury = Address::generate(env);
    let held = claims.balance(&holder);
    rec.call(|| locker.redeem(&cleared, &holder, &held));
    let rest = claims.balance(&lender);
    rec.call(|| locker.redeem(&cleared, &lender, &(rest / 2)));
    let risk_claims = TokenClient::new(env, &locker.series(&liquidated).claim_token);
    let risk_face = risk_claims.balance(&risk_lender);
    rec.call(|| locker.redeem(&liquidated, &risk_lender, &risk_face));
    let short_claims = TokenClient::new(env, &locker.series(&short).claim_token);
    let short_face = short_claims.balance(&short_lender);
    rec.call(|| locker.redeem(&short, &short_lender, &(short_face / 3)));
    let short_rest = short_claims.balance(&short_lender);
    rec.call(|| locker.redeem(&short, &short_lender, &short_rest));
    let locker_reserve = locker.reserve(&fixture.usdc);
    rec.call(|| locker.withdraw_reserve(&fixture.usdc, &treasury, &locker_reserve));
    let auction_reserve = auction.reserve(&fixture.usdc);
    rec.call(|| auction.withdraw_reserve(&fixture.usdc, &treasury, &(auction_reserve / 2)));

    let recorded = rec.events.into_inner();
    let mut seen = BTreeSet::new();
    for event in &recorded {
        assert!(
            seen.insert((event.ledger, event.tx, event.index)),
            "an event was recorded twice"
        );
    }
    let stuck_claims = locker.series(&stuck).claim_token;
    let claim_tokens = [
        contract_hex(&claims.address),
        contract_hex(&risk_claims.address),
        contract_hex(&stuck_claims),
        contract_hex(&short_claims.address),
    ];
    let named = |contract: &str, names: &[&str]| {
        let emitted: BTreeSet<&str> = recorded
            .iter()
            .filter(|event| event.contract == contract)
            .map(|event| event.name.as_str())
            .collect();
        let missing: std::vec::Vec<&&str> = names
            .iter()
            .filter(|name| !emitted.contains(**name))
            .collect();
        assert!(missing.is_empty(), "never emitted: {missing:?}");
    };
    named(&contract_hex(&auction.address), &AUCTION_EVENTS);
    named(&contract_hex(&locker.address), &LOCKER_EVENTS);
    named(&claim_tokens[0], &CLAIM_EVENTS);
    named(&contract_hex(&feed.address), &FEED_EVENTS);

    let mut state = State(std::vec::Vec::new());
    for id in [cleared, liquidated, failed, cancelled, stuck, short] {
        state.put(
            format!("auction.{id}"),
            auction
                .try_auction(&id)
                .ok()
                .and_then(Result::ok)
                .map(|v| v.to_xdr(env)),
        );
        state.put(
            format!("result.{id}"),
            auction.result(&id).map(|v| v.to_xdr(env)),
        );
        for (_, key) in orders.iter().filter(|(auction_id, _)| *auction_id == id) {
            let order = format!(
                "{}.{}",
                address_hex(env, &key.owner),
                hex(&key.commitment.to_array())
            );
            state.put(
                format!("order.{id}.{order}"),
                auction
                    .try_order(&id, key)
                    .ok()
                    .and_then(Result::ok)
                    .map(|v| v.to_xdr(env)),
            );
            state.put(
                format!("filled.{id}.{order}"),
                auction
                    .try_filled(&id, key)
                    .ok()
                    .and_then(Result::ok)
                    .map(|v| v.to_xdr(env)),
            );
        }
    }
    let people = [
        &lender,
        &dear,
        &silent,
        &borrower,
        &low,
        &thin,
        &risk_lender,
        &risky,
        &lonely,
        &stranded,
        &holder,
        &starter,
        &buyer,
        &friend,
        &payer,
        &treasury,
        &stuck_lender,
        &stuck_borrower,
        &short_lender,
        &short_borrower,
    ];
    for id in [cleared, liquidated, stuck, short] {
        state.put(
            format!("series.{id}"),
            locker
                .try_series(&id)
                .ok()
                .and_then(Result::ok)
                .map(|v| v.to_xdr(env)),
        );
        for sale_id in 0..locker.series(&id).next_sale_id {
            state.put(
                format!("sale.{id}.{sale_id}"),
                locker
                    .try_sale(&id, &sale_id)
                    .ok()
                    .and_then(Result::ok)
                    .map(|v| v.to_xdr(env)),
            );
        }
        let token = TokenClient::new(env, &locker.series(&id).claim_token);
        state.put(
            format!("claims.{id}.supply"),
            Some(
                claim_wasm::Client::new(env, &token.address)
                    .total_supply()
                    .to_xdr(env),
            ),
        );
        for person in people {
            let key = address_hex(env, person);
            state.put(
                format!("obligation.{id}.{key}"),
                locker
                    .try_obligation(&id, person)
                    .ok()
                    .and_then(Result::ok)
                    .map(|v| v.to_xdr(env)),
            );
            state.put(
                format!("claims.{id}.{key}"),
                Some(token.balance(person).to_xdr(env)),
            );
        }
    }
    for person in people {
        let key = address_hex(env, person);
        state.put(
            format!("auction_held.{key}"),
            Some(auction.held(&fixture.usdc, person).to_xdr(env)),
        );
        state.put(
            format!("locker_held.{key}"),
            Some(locker.held(&fixture.usdc, person).to_xdr(env)),
        );
    }
    state.put(
        "market.0".into(),
        auction
            .try_market(usdc, eurc, days)
            .ok()
            .and_then(Result::ok)
            .map(|v| v.to_xdr(env)),
    );
    for schedule_id in [ended, running] {
        state.put(
            format!("schedule.{schedule_id}"),
            auction
                .try_schedule(&schedule_id)
                .ok()
                .and_then(Result::ok)
                .map(|v| v.to_xdr(env)),
        );
        for slot in 0..2 {
            state.put(
                format!("opened.{schedule_id}.{slot}"),
                auction.opened(&schedule_id, &slot).map(|v| v.to_xdr(env)),
            );
        }
    }
    state.put(
        "feed.last_auction.28".into(),
        feed.last_auction(&28).map(|v| v.to_xdr(env)),
    );
    state.put(
        "auction_reserve".into(),
        Some(auction.reserve(&fixture.usdc).to_xdr(env)),
    );
    state.put(
        "locker_reserve".into(),
        Some(locker.reserve(&fixture.usdc).to_xdr(env)),
    );

    let json = render(
        env,
        &fixture,
        &feed.address,
        &claim_tokens,
        &recorded,
        &state,
    );
    let command = "USANCE_WRITE_FIXTURE=1 cargo test -p usance-auction indexer";
    check_fixture(FIXTURE, &json, command);

    let at_the_end = storage_checkpoint(
        env,
        &fixture,
        &feed.address,
        "end",
        &all,
        &[cleared, liquidated],
    );
    let storage = format!("{{\n  \"checkpoints\": [\n{before_clearing},\n{at_the_end}\n  ]\n}}\n");
    check_fixture(STORAGE_FIXTURE, &storage, command);
}

fn render(
    env: &Env,
    fixture: &Fixture,
    feed: &Address,
    claim_tokens: &[String],
    events: &[Recorded],
    state: &State,
) -> String {
    let mut out = String::from("{\n  \"contracts\": {\n");
    let _ = writeln!(
        out,
        "    \"auction\": \"{}\",",
        contract_hex(&fixture.client.address)
    );
    let _ = writeln!(
        out,
        "    \"locker\": \"{}\",",
        contract_hex(&fixture.locker.address)
    );
    let _ = writeln!(out, "    \"rateFeed\": \"{}\",", contract_hex(feed));
    let _ = writeln!(
        out,
        "    \"usdc\": \"{}\",",
        address_hex(env, &fixture.usdc)
    );
    let tokens = claim_tokens
        .iter()
        .map(|token| format!("\"{token}\""))
        .collect::<std::vec::Vec<_>>()
        .join(", ");
    let _ = writeln!(out, "    \"claimTokens\": [{tokens}]");
    out.push_str("  },\n  \"events\": [\n");
    for (i, event) in events.iter().enumerate() {
        let topics = event
            .topics
            .iter()
            .map(|topic| format!("\"{topic}\""))
            .collect::<std::vec::Vec<_>>()
            .join(", ");
        let _ = write!(
            out,
            "    {{ \"ledger\": {}, \"closedAt\": {}, \"tx\": {}, \"index\": {}, \"contract\": \"{}\", \"name\": \"{}\", \"topics\": [{}], \"data\": \"{}\" }}",
            event.ledger, event.closed_at, event.tx, event.index, event.contract, event.name, topics, event.data
        );
        out.push_str(if i + 1 < events.len() { ",\n" } else { "\n" });
    }
    out.push_str("  ],\n  \"state\": {\n");
    for (i, (key, value)) in state.0.iter().enumerate() {
        let _ = write!(out, "    \"{key}\": \"{value}\"");
        out.push_str(if i + 1 < state.0.len() { ",\n" } else { "\n" });
    }
    out.push_str("  }\n}\n");
    out
}
