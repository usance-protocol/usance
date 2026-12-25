use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, IntoVal};

use super::setup::{split, Fixture, MockOracle, HOUR, START, UNIT};
use crate::{AuctionStatus, Error, Schedule, Window};

const WEEK: u64 = 7 * 24 * HOUR;

fn calendar(fixture: &Fixture, open_ahead: u64, slots: u32) -> Schedule {
    let (terms, first) = split(&fixture.config());
    Schedule {
        purchase_token: terms.purchase_token,
        collateral_token: terms.collateral_token,
        term_days: terms.term_days,
        first,
        every: WEEK,
        open_ahead,
        slots,
    }
}

fn with_market(fixture: &Fixture) {
    let (terms, _) = split(&fixture.config());
    fixture.client.set_market(&terms);
}

#[test]
fn every_auction_prices_through_the_guard_named_at_deployment() {
    let fixture = Fixture::new();
    let elsewhere = fixture.env.register(MockOracle, ());
    let mut config = fixture.config();
    config.oracle = elsewhere.clone();
    let id = fixture.create(&config);
    assert_eq!(
        fixture.client.auction(&id).config.oracle,
        fixture.oracle.address
    );
    assert_eq!(fixture.client.oracle(), fixture.oracle.address);

    with_market(&fixture);
    let schedule_id = fixture.client.add_schedule(&calendar(&fixture, HOUR, 2));
    let opened = fixture.client.open_scheduled(&schedule_id, &0);
    assert_eq!(
        fixture.client.auction(&opened).config.oracle,
        fixture.oracle.address
    );
}

#[test]
fn a_slot_opens_once_inside_its_window_and_never_early_late_or_past_the_calendar() {
    let fixture = Fixture::new();
    with_market(&fixture);
    let schedule = calendar(&fixture, HOUR, 3);
    let schedule_id = fixture.client.add_schedule(&schedule);
    let open = |slot: u32| fixture.client.try_open_scheduled(&schedule_id, &slot);

    fixture.set_time(START - 1);
    assert_eq!(open(0), Err(Ok(Error::SlotNotDue)));
    fixture.set_time(START);
    let first = fixture.client.open_scheduled(&schedule_id, &0);
    assert_eq!(open(0), Err(Ok(Error::SlotOpened)));
    assert_eq!(fixture.client.opened(&schedule_id, &0), Some(first));
    assert_eq!(open(1), Err(Ok(Error::SlotNotDue)));
    assert_eq!(open(3), Err(Ok(Error::SlotOutOfRange)));

    fixture.set_time(START + HOUR + WEEK);
    assert_eq!(open(1), Err(Ok(Error::SlotMissed)));
    assert_eq!(fixture.client.opened(&schedule_id, &1), None);

    fixture.set_time(START + 2 * WEEK + HOUR - 1);
    let third = fixture.client.open_scheduled(&schedule_id, &2);
    let config = fixture.client.auction(&third).config;
    let first_window = schedule.first;
    assert_eq!(
        Window {
            commit_start: config.commit_start,
            commit_end: config.commit_end,
            reveal_end: config.reveal_end,
        },
        Window {
            commit_start: first_window.commit_start + 2 * WEEK,
            commit_end: first_window.commit_end + 2 * WEEK,
            reveal_end: first_window.reveal_end + 2 * WEEK,
        }
    );
}

#[test]
fn each_auction_takes_the_terms_that_stand_when_it_opens_and_keeps_them() {
    let fixture = Fixture::new();
    with_market(&fixture);
    let schedule_id = fixture.client.add_schedule(&calendar(&fixture, WEEK, 2));
    let before = fixture.client.open_scheduled(&schedule_id, &0);

    let (mut stricter, _) = split(&fixture.config());
    stricter.initial_margin_bps = 13_000;
    stricter.min_order = 500 * UNIT;
    fixture.client.set_market(&stricter);
    fixture.set_time(START + HOUR + WEEK - 1);
    let after = fixture.client.open_scheduled(&schedule_id, &1);

    let old = fixture.client.auction(&before).config;
    let new = fixture.client.auction(&after).config;
    assert_eq!(
        (old.initial_margin_bps, old.min_order),
        (10_500, 100 * UNIT)
    );
    assert_eq!(
        (new.initial_margin_bps, new.min_order),
        (13_000, 500 * UNIT)
    );
}

#[test]
fn nothing_opens_on_a_paused_market_a_broken_price_a_paused_auction_or_an_ended_calendar() {
    let fixture = Fixture::new();
    with_market(&fixture);
    let schedule_id = fixture.client.add_schedule(&calendar(&fixture, HOUR, 2));
    let open = || fixture.client.try_open_scheduled(&schedule_id, &0);
    let (terms, _) = split(&fixture.config());
    let (usdc, eurc, days) = (
        &terms.purchase_token,
        &terms.collateral_token,
        &terms.term_days,
    );

    fixture
        .client
        .pause_market(usdc, eurc, days, &fixture.guardian);
    assert_eq!(open(), Err(Ok(Error::MarketPaused)));
    fixture.client.resume_market(usdc, eurc, days);

    fixture.oracle.set_failing(&true);
    assert_eq!(open(), Err(Ok(Error::OracleFailed)));
    fixture.oracle.set_failing(&false);

    fixture.client.pause(&fixture.guardian);
    assert!(open().is_err());
    fixture.client.unpause(&fixture.guardian);

    let id = fixture.client.open_scheduled(&schedule_id, &0);
    fixture.client.end_schedule(&schedule_id, &fixture.guardian);
    fixture.set_time(START + WEEK);
    assert_eq!(
        fixture.client.try_open_scheduled(&schedule_id, &1),
        Err(Ok(Error::ScheduleEnded))
    );

    fixture
        .client
        .pause_market(usdc, eurc, days, &fixture.admin);
    fixture.set_time(START + HOUR);
    let (_, offer) = fixture.offer(id, 1_000 * UNIT, 400);
    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.after_reveal();
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Failed);
    assert_eq!(fixture.client.refund(&id, &offer), 0);
}

#[test]
fn only_the_admin_sets_terms_adds_and_resumes_and_only_the_guardian_or_admin_stops() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let stranger = Address::generate(env);
    let (terms, _) = split(&fixture.config());
    let (usdc, eurc, days) = (
        &terms.purchase_token,
        &terms.collateral_token,
        &terms.term_days,
    );
    with_market(&fixture);
    let schedule = calendar(&fixture, HOUR, 2);
    let schedule_id = fixture.client.add_schedule(&schedule);

    for wrong in [&stranger, &fixture.guardian] {
        fixture.sign_only(wrong, "set_market", (terms.clone(),).into_val(env));
        assert!(fixture.client.try_set_market(&terms).is_err());
        fixture.sign_only(wrong, "add_schedule", (schedule.clone(),).into_val(env));
        assert!(fixture.client.try_add_schedule(&schedule).is_err());
        fixture.sign_only(
            wrong,
            "resume_market",
            (usdc.clone(), eurc.clone(), *days).into_val(env),
        );
        assert!(fixture.client.try_resume_market(usdc, eurc, days).is_err());
    }
    fixture.sign_all();
    assert!(fixture
        .client
        .try_pause_market(usdc, eurc, days, &stranger)
        .is_err());
    assert!(fixture
        .client
        .try_end_schedule(&schedule_id, &stranger)
        .is_err());
    assert!(!fixture.client.market(usdc, eurc, days).paused);
    assert!(!fixture.client.schedule(&schedule_id).ended);

    fixture.sign_only(
        &fixture.guardian,
        "pause_market",
        (usdc.clone(), eurc.clone(), *days, fixture.guardian.clone()).into_val(env),
    );
    fixture
        .client
        .pause_market(usdc, eurc, days, &fixture.guardian);
    assert!(fixture.client.market(usdc, eurc, days).paused);

    fixture.sign_only(
        &fixture.admin,
        "end_schedule",
        (schedule_id, fixture.admin.clone()).into_val(env),
    );
    fixture.client.end_schedule(&schedule_id, &fixture.admin);
    assert!(fixture.client.schedule(&schedule_id).ended);

    fixture.sign_all();
    let (mut changed, _) = split(&fixture.config());
    changed.bond_bps = 99;
    fixture.client.set_market(&changed);
    let market = fixture.client.market(usdc, eurc, days);
    assert!(market.paused, "new terms do not lift a pause");
    assert_eq!(market.terms.bond_bps, 99);
}

#[test]
fn a_calendar_must_be_bounded_well_formed_and_for_a_known_market() {
    let fixture = Fixture::new();
    let add = |schedule: &Schedule| fixture.client.try_add_schedule(schedule);
    assert_eq!(
        add(&calendar(&fixture, HOUR, 2)),
        Err(Ok(Error::MarketNotFound))
    );
    with_market(&fixture);

    let broken: [fn(&mut Schedule); 8] = [
        |s| s.slots = 0,
        |s| s.slots = 28,
        |s| {
            s.every = 24 * HOUR;
            s.slots = 184;
        },
        |s| s.every = 0,
        |s| s.open_ahead = s.every + 1,
        |s| s.first.commit_end = s.first.commit_start,
        |s| s.first.reveal_end = s.first.commit_end,
        |s| s.every = u64::MAX / 2,
    ];
    for change in broken {
        let mut schedule = calendar(&fixture, HOUR, 26);
        change(&mut schedule);
        assert_eq!(add(&schedule), Err(Ok(Error::InvalidCalendar)));
    }
    assert_eq!(add(&calendar(&fixture, WEEK, 27)), Ok(Ok(0)));
    let mut daily = calendar(&fixture, HOUR, 183);
    daily.every = 24 * HOUR;
    daily.first.commit_end = daily.first.commit_start + 20 * HOUR;
    daily.first.reveal_end = daily.first.commit_start + 24 * HOUR;
    assert_eq!(add(&daily), Ok(Ok(1)));
    daily.first.reveal_end += 1;
    assert_eq!(add(&daily), Err(Ok(Error::InvalidCalendar)));
    assert_eq!(
        fixture.client.try_open_scheduled(&7, &0),
        Err(Ok(Error::ScheduleNotFound))
    );

    let (mut bad, _) = split(&fixture.config());
    bad.maintenance_margin_bps = 9_000;
    assert_eq!(
        fixture.client.try_set_market(&bad),
        Err(Ok(Error::InvalidMargin))
    );
}
