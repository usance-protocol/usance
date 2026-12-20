use soroban_sdk::Vec;
use usance_interfaces::oracle::OracleError;
use usance_math::{mul_div_floor, Rounding, BPS};

pub const MAX_SOURCES: u32 = 5;

// The middle price. Between two middle ones, `rounding` picks the lower or the higher.
pub fn median(
    readings: &Vec<Option<i128>>,
    quorum: u32,
    max_spread_bps: u32,
    rounding: Rounding,
) -> Result<i128, OracleError> {
    let mut prices = [0_i128; MAX_SOURCES as usize];
    let mut count = 0;
    for (slot, price) in prices.iter_mut().zip(readings.iter().flatten()) {
        *slot = price;
        count += 1;
    }
    let prices = &mut prices[..count];
    if count == 0 || count < quorum as usize {
        return Err(OracleError::Unavailable);
    }
    prices.sort_unstable();
    let middle = match rounding {
        Rounding::Down => prices[(count - 1) / 2],
        Rounding::Up => prices[count / 2],
    };
    let spread = mul_div_floor(middle, i128::from(max_spread_bps), BPS)
        .map_err(|_| OracleError::Unavailable)?;
    let agreeing = prices
        .iter()
        .filter(|price| price.abs_diff(middle) <= spread.unsigned_abs())
        .count();
    if agreeing < quorum as usize {
        return Err(OracleError::Deviated);
    }
    Ok(middle)
}
