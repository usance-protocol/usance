use proptest::prelude::*;
use usance_fenwick::{add, lower_bound, prefix_sum, MemStore, SIZE};

const MAX_AMOUNT: i128 = i64::MAX as i128;

fn index() -> impl Strategy<Value = u32> {
    prop_oneof![1..=16_u32, 1..=SIZE, (SIZE - 16)..=SIZE]
}

fn adds() -> impl Strategy<Value = Vec<(u32, i128)>> {
    prop::collection::vec((index(), 1..MAX_AMOUNT), 0..60)
}

fn build(adds: &[(u32, i128)]) -> (MemStore, Vec<i128>) {
    let mut store = MemStore::new();
    let mut model = vec![0_i128; SIZE as usize + 1];
    for (index, amount) in adds {
        add(&mut store, *index, *amount).unwrap();
        model[*index as usize] += amount;
    }
    (store, model)
}

fn model_prefix(model: &[i128], index: u32) -> i128 {
    model[1..=index as usize].iter().sum()
}

fn model_lower_bound(models: &[&[i128]], target: i128) -> Option<u32> {
    let mut sum = 0;
    for index in 1..=SIZE {
        sum += models.iter().map(|m| m[index as usize]).sum::<i128>();
        if sum >= target {
            return Some(index);
        }
    }
    None
}

proptest! {
    #[test]
    fn prefix_sums_match_a_plain_array(adds in adds(), queries in prop::collection::vec(0..=SIZE, 1..20)) {
        let (store, model) = build(&adds);
        for query in queries {
            prop_assert_eq!(prefix_sum(&store, query).unwrap(), model_prefix(&model, query));
        }
    }

    #[test]
    fn lower_bound_matches_a_linear_scan(adds in adds(), fraction in 0..=11_000_i128) {
        let (store, model) = build(&adds);
        let total = model_prefix(&model, SIZE);
        let target = total / 10_000 * fraction + fraction % 3;
        prop_assert_eq!(lower_bound(&[&store], target), model_lower_bound(&[&model], target));
    }

    #[test]
    fn lower_bound_over_two_trees_matches_a_linear_scan(
        first in adds(),
        second in adds(),
        fraction in 0..=11_000_i128,
    ) {
        let (first_store, first_model) = build(&first);
        let (second_store, second_model) = build(&second);
        let total = model_prefix(&first_model, SIZE) + model_prefix(&second_model, SIZE);
        let target = total / 10_000 * fraction + fraction % 3;
        prop_assert_eq!(
            lower_bound(&[&first_store, &second_store], target),
            model_lower_bound(&[&first_model, &second_model], target)
        );
    }

    #[test]
    fn the_order_of_adds_does_not_matter(adds in adds()) {
        let (forward, _) = build(&adds);
        let reversed: Vec<_> = adds.iter().rev().cloned().collect();
        let (backward, _) = build(&reversed);
        for index in [1, 2, 3, 4096, 4097, SIZE - 1, SIZE] {
            prop_assert_eq!(prefix_sum(&forward, index), prefix_sum(&backward, index));
        }
    }
}
