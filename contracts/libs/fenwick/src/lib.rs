#![no_std]

// Binary indexed tree over 1-based indices, after Ajna's Deposits.sol without its scaling array.
pub const SIZE: u32 = 8192;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FenwickError {
    IndexOutOfRange,
    AmountNotPositive,
    Overflow,
}

pub trait NodeStore {
    fn get(&self, node: u32) -> i128;
    fn set(&mut self, node: u32, value: i128);
}

fn lsb(index: u32) -> u32 {
    index & index.wrapping_neg()
}

pub fn total<S: NodeStore>(store: &S) -> i128 {
    store.get(SIZE)
}

pub fn add<S: NodeStore>(store: &mut S, index: u32, amount: i128) -> Result<(), FenwickError> {
    if index == 0 || index > SIZE {
        return Err(FenwickError::IndexOutOfRange);
    }
    if amount <= 0 {
        return Err(FenwickError::AmountNotPositive);
    }
    // The root holds the total, so if it fits every other node fits.
    total(store)
        .checked_add(amount)
        .ok_or(FenwickError::Overflow)?;
    let mut node = index;
    while node <= SIZE {
        store.set(node, store.get(node) + amount);
        node += lsb(node);
    }
    Ok(())
}

pub fn prefix_sum<S: NodeStore>(store: &S, index: u32) -> Result<i128, FenwickError> {
    if index > SIZE {
        return Err(FenwickError::IndexOutOfRange);
    }
    let mut sum = 0;
    let mut node = index;
    while node > 0 {
        sum += store.get(node);
        node -= lsb(node);
    }
    Ok(sum)
}

// Lowest index whose prefix sum, added across all stores, reaches the target.
pub fn lower_bound<S: NodeStore>(stores: &[&S], target: i128) -> Option<u32> {
    let mut position = 0;
    let mut remaining = target;
    let mut bit = SIZE;
    while bit > 0 {
        let next = position + bit;
        if next <= SIZE {
            let value = stores
                .iter()
                .fold(0_i128, |sum, store| sum.saturating_add(store.get(next)));
            if value < remaining {
                position = next;
                remaining -= value;
            }
        }
        bit >>= 1;
    }
    if position == SIZE {
        None
    } else {
        Some(position + 1)
    }
}

#[cfg(any(test, feature = "testutils"))]
pub struct MemStore([i128; SIZE as usize + 1]);

#[cfg(any(test, feature = "testutils"))]
impl MemStore {
    pub fn new() -> Self {
        Self([0; SIZE as usize + 1])
    }
}

#[cfg(any(test, feature = "testutils"))]
impl Default for MemStore {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(any(test, feature = "testutils"))]
impl NodeStore for MemStore {
    fn get(&self, node: u32) -> i128 {
        self.0[node as usize]
    }

    fn set(&mut self, node: u32, value: i128) {
        self.0[node as usize] = value;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_empty_tree_sums_to_zero() {
        let store = MemStore::new();
        assert_eq!(prefix_sum(&store, SIZE), Ok(0));
        assert_eq!(total(&store), 0);
    }

    #[test]
    fn a_prefix_includes_its_own_index_and_nothing_above() {
        let mut store = MemStore::new();
        add(&mut store, 5, 70).unwrap();
        assert_eq!(prefix_sum(&store, 4), Ok(0));
        assert_eq!(prefix_sum(&store, 5), Ok(70));
        assert_eq!(prefix_sum(&store, SIZE), Ok(70));
    }

    #[test]
    fn the_first_and_last_index_are_usable() {
        let mut store = MemStore::new();
        add(&mut store, 1, 3).unwrap();
        add(&mut store, SIZE, 4).unwrap();
        assert_eq!(prefix_sum(&store, 1), Ok(3));
        assert_eq!(prefix_sum(&store, SIZE - 1), Ok(3));
        assert_eq!(total(&store), 7);
    }

    #[test]
    fn indices_outside_the_tree_are_rejected() {
        let mut store = MemStore::new();
        assert_eq!(add(&mut store, 0, 1), Err(FenwickError::IndexOutOfRange));
        assert_eq!(
            add(&mut store, SIZE + 1, 1),
            Err(FenwickError::IndexOutOfRange)
        );
        assert_eq!(
            prefix_sum(&store, SIZE + 1),
            Err(FenwickError::IndexOutOfRange)
        );
    }

    #[test]
    fn amounts_must_be_positive() {
        let mut store = MemStore::new();
        assert_eq!(add(&mut store, 1, 0), Err(FenwickError::AmountNotPositive));
        assert_eq!(add(&mut store, 1, -1), Err(FenwickError::AmountNotPositive));
    }

    #[test]
    fn an_overflowing_add_changes_nothing() {
        let mut store = MemStore::new();
        add(&mut store, 9, i128::MAX).unwrap();
        assert_eq!(add(&mut store, 3, 1), Err(FenwickError::Overflow));
        assert_eq!(prefix_sum(&store, 8), Ok(0));
        assert_eq!(total(&store), i128::MAX);
    }

    #[test]
    fn lower_bound_finds_the_index_where_the_sum_is_reached() {
        let mut store = MemStore::new();
        add(&mut store, 10, 50).unwrap();
        add(&mut store, 20, 50).unwrap();
        assert_eq!(lower_bound(&[&store], 1), Some(10));
        assert_eq!(lower_bound(&[&store], 50), Some(10));
        assert_eq!(lower_bound(&[&store], 51), Some(20));
        assert_eq!(lower_bound(&[&store], 100), Some(20));
    }

    #[test]
    fn lower_bound_is_none_when_the_total_is_too_small() {
        let mut store = MemStore::new();
        add(&mut store, SIZE, 5).unwrap();
        assert_eq!(lower_bound(&[&store], 5), Some(SIZE));
        assert_eq!(lower_bound(&[&store], 6), None);
    }

    #[test]
    fn lower_bound_adds_prefixes_across_stores() {
        let mut first = MemStore::new();
        let mut second = MemStore::new();
        add(&mut first, 100, 30).unwrap();
        add(&mut second, 200, 30).unwrap();
        assert_eq!(lower_bound(&[&first, &second], 30), Some(100));
        assert_eq!(lower_bound(&[&first, &second], 31), Some(200));
        assert_eq!(lower_bound(&[&first, &second], 61), None);
    }
}
