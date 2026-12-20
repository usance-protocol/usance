use proptest::prelude::*;
use soroban_sdk::{Env, U256};
use usance_math::{claim_face, mul_div_ceil, mul_div_floor, pro_rata, repurchase_price, MathError};

const MAX_AMOUNT: i128 = 1_000_000_000_000_000_000_000_000_000;
const CLASSIC_ASSET_MAX: i128 = i64::MAX as i128;

fn any_size() -> impl Strategy<Value = i128> {
    (0..=i128::MAX, 0..127_u32).prop_map(|(value, shift)| value >> shift)
}

#[test]
fn products_above_128_bits_match_the_host_at_every_size() {
    let env = Env::default();
    let wide = |value: i128| U256::from_u128(&env, value.unsigned_abs());
    let max = i128::MAX;
    let check = |x: i128, y: i128, d: i128| {
        let product = wide(x).mul(&wide(y));
        let narrow = |value: U256| {
            value
                .to_u128()
                .and_then(|v| i128::try_from(v).ok())
                .ok_or(MathError::Overflow)
        };
        let floor = product.div(&wide(d));
        let exact = floor.mul(&wide(d)) == product;
        let ceil = if exact {
            floor.clone()
        } else {
            floor.add(&U256::from_u32(&env, 1))
        };
        assert_eq!(mul_div_floor(x, y, d), narrow(floor), "{x} * {y} / {d}");
        assert_eq!(mul_div_ceil(x, y, d), narrow(ceil), "{x} * {y} / {d}");
    };
    for (x, y, d) in [
        (max, max, max),
        (max, max, 1),
        (max, max, max - 1),
        (max, max - 1, max),
        (max - 1, max - 1, max),
        (max, 2, 2),
        (max, 2, 3),
        (1 << 126, 1 << 126, 1 << 124),
        (1 << 126, 1 << 126, (1 << 124) + 1),
    ] {
        check(x, y, d);
    }
    proptest!(ProptestConfig::with_cases(4_096), |(x in any_size(), y in any_size(), d in any_size())| {
        check(x, y, d.max(1));
    });
}

proptest! {
    #[test]
    fn floor_is_the_exact_quotient(x in 0..MAX_AMOUNT, y in 0..1_000_000_i128, d in 1..MAX_AMOUNT) {
        let floor = mul_div_floor(x, y, d).unwrap();
        prop_assert!(floor * d <= x * y);
        prop_assert!((floor + 1) * d > x * y);
    }

    #[test]
    fn ceil_is_floor_or_one_more(x in 0..MAX_AMOUNT, y in 0..1_000_000_i128, d in 1..MAX_AMOUNT) {
        let floor = mul_div_floor(x, y, d).unwrap();
        let ceil = mul_div_ceil(x, y, d).unwrap();
        prop_assert!(ceil == floor || ceil == floor + 1);
        prop_assert!(ceil * d >= x * y);
    }

    #[test]
    fn claims_never_exceed_the_debt(p in 0..MAX_AMOUNT, rate in 0..8_192_u32, days in 0..3_651_u32) {
        let face = claim_face(p, rate, days).unwrap();
        let owed = repurchase_price(p, rate, days).unwrap();
        prop_assert!(p <= face);
        prop_assert!(face <= owed);
        prop_assert!(owed - face <= 1);
    }

    #[test]
    fn pro_rata_shares_never_exceed_what_is_shared(
        amounts in prop::collection::vec(1..CLASSIC_ASSET_MAX / 20, 1..20),
        share_bps in 0..=10_000_i128,
    ) {
        let total: i128 = amounts.iter().sum();
        let share = total / 10_000 * share_bps;
        let filled: i128 = amounts.iter().map(|a| pro_rata(*a, share, total).unwrap()).sum();
        prop_assert!(filled <= share);
        prop_assert!(share - filled < amounts.len() as i128);
    }
}
