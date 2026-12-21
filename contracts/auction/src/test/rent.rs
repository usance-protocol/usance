use std::{string::String, vec::Vec};

use soroban_sdk::{
    xdr::{LedgerKey, ScAddress, ScVal},
    Address,
};

use super::setup::Fixture;

const DAY: u32 = 17_280;
const USER: [&str; 3] = ["Order", "Obligation", "Held"];
const SHARED: [&str; 8] = [
    "Auction", "Node", "Result", "Reserve", "Role", "Series", "Sale", "Recorded",
];

fn variant(key: &ScVal) -> Option<String> {
    let ScVal::Vec(Some(parts)) = key else {
        return None;
    };
    match parts.first() {
        Some(ScVal::Symbol(name)) => String::from_utf8(name.0.to_vec()).ok(),
        _ => None,
    }
}

#[test]
fn a_loan_leaves_shared_state_at_most_a_day_ahead_and_user_records_at_120_days() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let env = &fixture.env;
    let now = env.ledger().sequence();
    let ours: [Address; 2] = [
        fixture.client.address.clone(),
        fixture.locker.address.clone(),
    ];
    let ours: Vec<ScAddress> = ours.iter().map(ScAddress::from).collect();

    let (mut user, mut shared, mut instances) = (0, 0, 0);
    for (key, (_, live_until)) in env.to_ledger_snapshot().ledger_entries {
        let LedgerKey::ContractData(data) = *key else {
            continue;
        };
        if !ours.contains(&data.contract) {
            continue;
        }
        let ttl = live_until.expect("persistent entries have a TTL") - now;
        if data.key == ScVal::LedgerKeyContractInstance {
            assert!(ttl <= 31 * DAY, "instance at {} days", ttl / DAY);
            instances += 1;
            continue;
        }
        match variant(&data.key) {
            Some(name) if USER.contains(&name.as_str()) => {
                assert_eq!(ttl, 120 * DAY, "{name} at {} days", ttl / DAY);
                user += 1;
            }
            Some(name) if SHARED.contains(&name.as_str()) => {
                assert!(ttl <= 46 * DAY, "{name} at {} days", ttl / DAY);
                shared += 1;
            }
            _ => {}
        }
    }
    assert_eq!(instances, 2);
    assert!(user >= 3, "the loan's orders and obligation were checked");
    assert!(shared >= 5, "the loan's shared records were checked");
    assert!(fixture.locker.obligation(&loan.id, &loan.borrower).debt > 0);
}
