use std::cell::{Cell, RefCell};
use std::fmt::Write as _;
use std::format;
use std::string::{String, ToString};

use soroban_sdk::testutils::{Events as _, Ledger as _};
use soroban_sdk::xdr::{self, Limits, ScAddress, ToXdr, WriteXdr};
use soroban_sdk::{Address, Bytes, Env};
use usance_auction::Side;

use super::setup::{Fixture, UNIT};

const FIRST_LEDGER: u32 = 2_000;
const PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../services/indexer/test/fixtures/vault.json"
);
const K: i128 = 1_000 * UNIT;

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
    vault: Address,
    ledger: Cell<u32>,
    events: RefCell<std::vec::Vec<Recorded>>,
}

impl Recorder<'_> {
    fn call<T>(&self, run: impl FnOnce() -> T) -> T {
        let ledger = self.ledger.get() + 1;
        self.ledger.set(ledger);
        self.env.ledger().set_sequence_number(ledger);
        let out = run();
        let vault = contract_hex(&self.vault);
        let mut events = self.events.borrow_mut();
        for (index, event) in self.env.events().all().events().iter().enumerate() {
            let xdr::ContractEventBody::V0(body) = &event.body;
            let contract = match &event.contract_id {
                Some(id) => hex(&id.0 .0),
                None => continue,
            };
            if contract != vault {
                continue;
            }
            let name = match body.topics.first() {
                Some(xdr::ScVal::Symbol(symbol)) => symbol.to_string(),
                _ => panic!("event without a name topic"),
            };
            events.push(Recorded {
                ledger,
                closed_at: self.env.ledger().timestamp(),
                tx: 0,
                index: index as u32,
                contract,
                name,
                topics: body.topics.iter().map(scval_hex).collect(),
                data: scval_hex(&body.data),
            });
        }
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

#[test]
fn the_vault_fixture_records_every_vault_event_and_the_views_it_leads_to() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let vault = &fixture.vault;
    let schedule = fixture.schedule_id;
    let recorder = Recorder {
        env,
        vault: vault.address.clone(),
        ledger: Cell::new(FIRST_LEDGER),
        events: RefCell::new(std::vec::Vec::new()),
    };
    let ada = fixture.lender(5 * K);
    let bea = fixture.lender(5 * K);
    let cyd = fixture.lender(5 * K);
    let eve = fixture.lender(5 * K);
    let seal = |slot: u32, tick: u32, salt: u8| {
        fixture.seal_slot(slot, &vault.address, Side::Offer, tick, salt)
    };

    recorder.call(|| vault.deposit(&ada, &(3 * K)));
    recorder.call(|| vault.deposit(&bea, &(3 * K)));
    recorder.call(|| vault.deposit(&cyd, &K));
    recorder.call(|| vault.deposit(&eve, &(2 * K)));
    recorder.call(|| vault.queue_offer(&ada, &schedule, &0, &K, &seal(0, 300, 1), &None));
    recorder.call(|| vault.queue_offer(&bea, &schedule, &0, &K, &seal(0, 300, 2), &None));
    recorder
        .call(|| vault.queue_offer(&cyd, &schedule, &0, &(100 * UNIT), &seal(0, 300, 3), &None));
    recorder
        .call(|| vault.queue_offer(&cyd, &schedule, &1, &(100 * UNIT), &seal(1, 300, 4), &None));
    recorder.call(|| vault.cancel_queued(&cyd, &schedule, &0));
    recorder
        .call(|| vault.queue_offer(&eve, &schedule, &0, &(500 * UNIT), &seal(0, 300, 5), &None));
    recorder.call(|| vault.queue_offer(&ada, &schedule, &5, &(50 * UNIT), &seal(5, 250, 6), &None));
    recorder.call(|| vault.queue_offer(&eve, &schedule, &5, &(60 * UNIT), &seal(5, 260, 7), &None));
    let id = fixture.open(0);
    let ada_order = recorder.call(|| vault.commit_queued(&ada, &schedule, &0));
    let bea_order = recorder.call(|| vault.commit_queued(&bea, &schedule, &0));
    let eve_order = recorder.call(|| vault.commit_queued(&eve, &schedule, &0));
    let borrower = fixture.borrower(10 * K, 2 * K);
    let bid_seal = fixture.seal_slot(0, &borrower, Side::Bid, 400, 9);
    let bid = fixture
        .auction
        .commit_bid(&id, &borrower, &K, &(1_200 * UNIT), &bid_seal, &None);
    fixture.to_reveal(0);
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&ada_order),
        &300,
        &fixture.salt(1),
    );
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&bea_order),
        &300,
        &fixture.salt(2),
    );
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&eve_order),
        &300,
        &fixture.salt(5),
    );
    fixture.auction.reveal(&id, &bid, &400, &fixture.salt(9));
    let second = fixture.open(1);
    fixture.auction.clear(&id);
    recorder.call(|| vault.collect(&id, &ada_order));
    recorder.call(|| vault.collect(&id, &bea_order));
    recorder.call(|| vault.collect(&id, &eve_order));
    fixture.auction.settle(&id, &bid);
    recorder.call(|| vault.claim_blnd(&bea, &bea));
    let cyd_order = recorder.call(|| vault.commit_queued(&cyd, &schedule, &1));
    recorder.call(|| vault.cancel_committed(&cyd, &second, &cyd_order));

    fixture.set_time(fixture.maturity(0) - super::setup::DAY);
    let debt = fixture.locker.obligation(&id, &borrower).debt;
    fixture.locker.repay(&id, &borrower, &borrower, &debt);
    fixture.set_time(fixture.maturity(0) + super::setup::DAY);
    recorder.call(|| vault.redeem_matured(&ada, &id));
    recorder.call(|| vault.take_claims(&bea, &id, &bea));
    recorder.call(|| vault.set_cap(&(20 * K)));
    let shares = vault.account(&bea).b_tokens;
    recorder.call(|| vault.withdraw(&bea, &(shares / 2), &bea));
    recorder.call(|| vault.claim_blnd(&ada, &ada));

    let mut state: std::vec::Vec<(String, String)> = std::vec::Vec::new();
    for lender in [&ada, &bea, &cyd, &eve] {
        let key = bytes_hex(&lender.clone().to_xdr(env));
        state.push((
            format!("account.{key}"),
            bytes_hex(&vault.account(lender).to_xdr(env)),
        ));
        state.push((
            format!("claims.{key}.{id}"),
            bytes_hex(&vault.claims(lender, &id).to_xdr(env)),
        ));
        for slot in [0u32, 1, 5] {
            let queued = vault.queued(lender, &schedule, &slot);
            state.push((
                format!("queued.{key}.{schedule}.{slot}"),
                bytes_hex(&queued.to_xdr(env)),
            ));
        }
    }
    for (auction_id, commitment) in [
        (id, ada_order),
        (id, bea_order),
        (id, eve_order),
        (second, cyd_order),
    ] {
        let position = vault.position(&auction_id, &commitment);
        state.push((
            format!("position.{auction_id}.{}", hex(&commitment.to_array())),
            bytes_hex(&position.to_xdr(env)),
        ));
    }
    let (claimed, paid) = vault.emissions();
    state.push(("emissions.paid".into(), bytes_hex(&paid.to_xdr(env))));
    state.push(("emissions.claimed".into(), bytes_hex(&claimed.to_xdr(env))));

    let events = recorder.events.borrow();
    let mut json = String::from("{\n  \"contracts\": {\n");
    let _ = writeln!(
        json,
        "    \"lendVault\": \"{}\"",
        contract_hex(&vault.address)
    );
    json.push_str("  },\n  \"events\": [\n");
    for (i, event) in events.iter().enumerate() {
        let topics: std::vec::Vec<String> =
            event.topics.iter().map(|t| format!("\"{t}\"")).collect();
        let _ = write!(
            json,
            "    {{ \"ledger\": {}, \"closedAt\": {}, \"tx\": {}, \"index\": {}, \"contract\": \"{}\", \"name\": \"{}\", \"topics\": [{}], \"data\": \"{}\" }}",
            event.ledger, event.closed_at, event.tx, event.index, event.contract, event.name, topics.join(", "), event.data
        );
        json.push_str(if i + 1 < events.len() { ",\n" } else { "\n" });
    }
    json.push_str("  ],\n  \"state\": {\n");
    for (i, (key, value)) in state.iter().enumerate() {
        let _ = write!(json, "    \"{key}\": \"{value}\"");
        json.push_str(if i + 1 < state.len() { ",\n" } else { "\n" });
    }
    json.push_str("  }\n}\n");

    if std::env::var_os("USANCE_WRITE_FIXTURE").is_some() {
        std::fs::write(PATH, &json).expect("the fixture can be written");
    }
    let committed = std::fs::read_to_string(PATH).unwrap_or_default();
    assert!(
        committed == json,
        "{PATH} is out of date: run USANCE_WRITE_FIXTURE=1 cargo test -p usance-lend-vault indexer"
    );
}
