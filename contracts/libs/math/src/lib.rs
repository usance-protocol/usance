#![no_std]

pub const TICKS_PER_UNIT: i128 = 10_000;
pub const DAYS_PER_YEAR: i128 = 360;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MathError {
    Overflow,
    DivisionByZero,
    NegativeInput,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rounding {
    Down,
    Up,
}

pub fn mul_div(x: i128, y: i128, denominator: i128, rounding: Rounding) -> Result<i128, MathError> {
    if x < 0 || y < 0 || denominator < 0 {
        return Err(MathError::NegativeInput);
    }
    if denominator == 0 {
        return Err(MathError::DivisionByZero);
    }
    let product = x.checked_mul(y).ok_or(MathError::Overflow)?;
    let quotient = product / denominator;
    if rounding == Rounding::Up && product % denominator != 0 {
        return quotient.checked_add(1).ok_or(MathError::Overflow);
    }
    Ok(quotient)
}

pub fn mul_div_floor(x: i128, y: i128, denominator: i128) -> Result<i128, MathError> {
    mul_div(x, y, denominator, Rounding::Down)
}

pub fn mul_div_ceil(x: i128, y: i128, denominator: i128) -> Result<i128, MathError> {
    mul_div(x, y, denominator, Rounding::Up)
}

// Simple interest, actual/360: principal x rate x days / 360 (ICMA repo convention).
pub fn simple_interest(
    principal: i128,
    rate_ticks: u32,
    term_days: u32,
    rounding: Rounding,
) -> Result<i128, MathError> {
    if principal < 0 {
        return Err(MathError::NegativeInput);
    }
    let annual = principal
        .checked_mul(i128::from(rate_ticks))
        .ok_or(MathError::Overflow)?;
    mul_div(
        annual,
        i128::from(term_days),
        TICKS_PER_UNIT * DAYS_PER_YEAR,
        rounding,
    )
}

// What the borrower owes: rounds up.
pub fn repurchase_price(
    principal: i128,
    rate_ticks: u32,
    term_days: u32,
) -> Result<i128, MathError> {
    let interest = simple_interest(principal, rate_ticks, term_days, Rounding::Up)?;
    principal.checked_add(interest).ok_or(MathError::Overflow)
}

// What the lender is owed: rounds down.
pub fn claim_face(principal: i128, rate_ticks: u32, term_days: u32) -> Result<i128, MathError> {
    let interest = simple_interest(principal, rate_ticks, term_days, Rounding::Down)?;
    principal.checked_add(interest).ok_or(MathError::Overflow)
}

pub fn pro_rata(amount: i128, share: i128, total: i128) -> Result<i128, MathError> {
    mul_div_floor(amount, share, total)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn floor_and_ceil_differ_by_one_on_a_remainder() {
        assert_eq!(mul_div_floor(10, 1, 3), Ok(3));
        assert_eq!(mul_div_ceil(10, 1, 3), Ok(4));
    }

    #[test]
    fn floor_and_ceil_agree_on_an_exact_division() {
        assert_eq!(mul_div_floor(10, 3, 5), Ok(6));
        assert_eq!(mul_div_ceil(10, 3, 5), Ok(6));
    }

    #[test]
    fn zero_denominator_is_an_error() {
        assert_eq!(mul_div_floor(1, 1, 0), Err(MathError::DivisionByZero));
    }

    #[test]
    fn negative_inputs_are_rejected() {
        assert_eq!(mul_div_floor(-1, 1, 1), Err(MathError::NegativeInput));
        assert_eq!(mul_div_floor(1, -1, 1), Err(MathError::NegativeInput));
        assert_eq!(mul_div_floor(1, 1, -1), Err(MathError::NegativeInput));
        assert_eq!(
            simple_interest(-1, 1, 1, Rounding::Down),
            Err(MathError::NegativeInput)
        );
    }

    #[test]
    fn overflow_is_an_error_not_a_wrap() {
        assert_eq!(mul_div_floor(i128::MAX, 2, 1), Err(MathError::Overflow));
        assert_eq!(
            simple_interest(i128::MAX, 2, 1, Rounding::Down),
            Err(MathError::Overflow)
        );
        assert_eq!(repurchase_price(i128::MAX, 0, 0), Ok(i128::MAX));
        assert_eq!(
            repurchase_price(i128::MAX / 10_000, 8_191, 360),
            Err(MathError::Overflow)
        );
    }

    #[test]
    fn servicing_fee_matches_the_prd_example() {
        let one_million_usdc = 1_000_000 * 10_000_000;
        let fee = simple_interest(one_million_usdc, 30, 28, Rounding::Up);
        assert_eq!(fee, Ok(2_333_333_334));
    }

    #[test]
    fn a_full_year_at_five_percent_is_five_percent() {
        assert_eq!(
            simple_interest(1_000_000, 500, 360, Rounding::Down),
            Ok(50_000)
        );
    }

    #[test]
    fn the_borrower_owes_at_least_what_the_lender_is_owed() {
        assert_eq!(claim_face(1_000, 333, 7), Ok(1_000));
        assert_eq!(repurchase_price(1_000, 333, 7), Ok(1_001));
    }

    #[test]
    fn pro_rata_rounds_down() {
        assert_eq!(pro_rata(100, 1, 3), Ok(33));
    }

    #[test]
    fn pro_rata_fits_for_any_classic_asset_amount() {
        let max = i128::from(i64::MAX);
        assert_eq!(pro_rata(max, max, max), Ok(max));
    }

    #[test]
    fn large_amounts_at_the_highest_rate_and_a_ten_year_term_fit() {
        let amount = 10_i128.pow(27);
        assert!(repurchase_price(amount, 8_191, 3_650).is_ok());
    }
}
