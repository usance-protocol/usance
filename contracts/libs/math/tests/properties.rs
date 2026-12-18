use proptest::prelude::*;
use usance_math::{claim_face, mul_div_ceil, mul_div_floor, pro_rata, repurchase_price};

const MAX_AMOUNT: i128 = 1_000_000_000_000_000_000_000_000_000;
const CLASSIC_ASSET_MAX: i128 = i64::MAX as i128;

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
