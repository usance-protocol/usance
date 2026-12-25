use proptest::prelude::*;
use soroban_sdk::Address;

use super::setup::{jump, Fixture, UNIT};

#[derive(Clone, Debug)]
enum Step {
    Deposit(usize, i128),
    Withdraw(usize, u8),
    ClaimBlnd(usize),
    Wait(u64),
}

fn step() -> impl Strategy<Value = Step> {
    prop_oneof![
        (0..3usize, 1..200_000i128).prop_map(|(who, usdc)| Step::Deposit(who, usdc * UNIT / 10)),
        (0..3usize, 1..=100u8).prop_map(|(who, percent)| Step::Withdraw(who, percent)),
        (0..3usize).prop_map(Step::ClaimBlnd),
        (1..48u64).prop_map(|hours| Step::Wait(hours * 3_600)),
    ]
}

fn check(fixture: &Fixture, lenders: &[Address]) {
    let recorded: i128 = lenders
        .iter()
        .map(|lender| fixture.vault.account(lender).b_tokens)
        .sum();
    assert_eq!(fixture.vault.shares(), recorded);
    let held = fixture
        .pool
        .get_positions(&fixture.vault.address)
        .supply
        .get(fixture.vault.config().reserve_index)
        .unwrap_or(0);
    assert!(held >= recorded);
    assert_eq!(fixture.usdc_of(&fixture.vault.address), 0);
    let (claimed, paid) = fixture.vault.emissions();
    assert!(paid <= claimed);
    assert_eq!(fixture.blnd_of(&fixture.vault.address), claimed - paid);
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(12))]

    #[test]
    fn no_lender_gains_from_rounding_and_every_b_token_and_blnd_is_owned(steps in prop::collection::vec(step(), 1..24)) {
        let fixture = Fixture::new();
        let lenders: [Address; 3] = core::array::from_fn(|_| fixture.lender(100_000 * UNIT));
        let mut put_in = [0i128; 3];
        let mut taken_out = [0i128; 3];
        let mut operations = [0i128; 3];
        for step in steps {
            match step {
                Step::Deposit(who, amount) => {
                    if fixture.vault.try_deposit(&lenders[who], &amount).is_ok() {
                        put_in[who] += amount;
                        operations[who] += 1;
                    }
                }
                Step::Withdraw(who, percent) => {
                    let shares = fixture.vault.account(&lenders[who]).b_tokens * i128::from(percent) / 100;
                    if shares > 0 {
                        if let Ok(Ok(amount)) = fixture.vault.try_withdraw(&lenders[who], &shares, &lenders[who]) {
                            taken_out[who] += amount;
                            operations[who] += 1;
                        }
                    }
                }
                Step::ClaimBlnd(who) => {
                    let _ = fixture.vault.try_claim_blnd(&lenders[who], &lenders[who]);
                }
                Step::Wait(seconds) => jump(&fixture.env, seconds),
            }
            check(&fixture, &lenders);
        }
        for (who, lender) in lenders.iter().enumerate() {
            let shares = fixture.vault.account(lender).b_tokens;
            if shares > 0 {
                taken_out[who] += fixture.vault.withdraw(lender, &shares, lender);
                operations[who] += 1;
            }
            prop_assert_eq!(fixture.vault.account(lender).b_tokens, 0);
            let rate_now = fixture.pool.get_reserve(&fixture.usdc).data.b_rate;
            prop_assert!(rate_now >= 1_000_000_000_000);
            prop_assert!(
                taken_out[who] + 2 * operations[who] >= put_in[who],
                "lender {} put in {} and took out {} over {} operations",
                who,
                put_in[who],
                taken_out[who],
                operations[who]
            );
        }
        check(&fixture, &lenders);
        prop_assert_eq!(fixture.vault.shares(), 0);
    }
}
