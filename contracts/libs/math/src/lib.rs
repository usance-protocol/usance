#![no_std]

pub const TICKS_PER_UNIT: i128 = 10_000;
pub const DAYS_PER_YEAR: i128 = 360;
pub const BPS: i128 = 10_000;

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
    let (quotient, remainder) = match x.checked_mul(y) {
        Some(product) => (product / denominator, product % denominator),
        None => wide_mul_div(x, y, denominator)?,
    };
    if rounding == Rounding::Up && remainder != 0 {
        return quotient.checked_add(1).ok_or(MathError::Overflow);
    }
    Ok(quotient)
}

// The same for a product above 128 bits. Inputs are not negative.
fn wide_mul_div(x: i128, y: i128, denominator: i128) -> Result<(i128, i128), MathError> {
    let divisor = denominator.unsigned_abs();
    let (high, mut low) = wide_mul(x.unsigned_abs(), y.unsigned_abs());
    if high >= divisor {
        return Err(MathError::Overflow);
    }
    // Binary long division. `remainder` stays below 2^127, so the shift cannot overflow.
    let (mut quotient, mut remainder) = (0_u128, high);
    for _ in 0..u128::BITS {
        remainder = (remainder << 1) | (low >> 127);
        low <<= 1;
        quotient <<= 1;
        if remainder >= divisor {
            remainder -= divisor;
            quotient |= 1;
        }
    }
    let signed = |value: u128| i128::try_from(value).map_err(|_| MathError::Overflow);
    Ok((signed(quotient)?, signed(remainder)?))
}

// Schoolbook multiplication on 64-bit halves. Returns the high and low 128 bits.
fn wide_mul(x: u128, y: u128) -> (u128, u128) {
    let half = u128::from(u64::MAX);
    let (x_high, x_low) = (x >> 64, x & half);
    let (y_high, y_low) = (y >> 64, y & half);
    let low = x_low * y_low;
    let first = x_high * y_low + (low >> 64);
    let second = x_low * y_high + (first & half);
    let high = x_high * y_high + (first >> 64) + (second >> 64);
    (high, (second << 64) | (low & half))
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

pub fn bps_ceil(amount: i128, bps: u32) -> Result<i128, MathError> {
    mul_div_ceil(amount, i128::from(bps), BPS)
}

// Collateral value a loan needs: the repurchase price times the margin, rounded up.
pub fn margin_requirement(
    principal: i128,
    rate_ticks: u32,
    term_days: u32,
    margin_bps: u32,
) -> Result<i128, MathError> {
    bps_ceil(
        repurchase_price(principal, rate_ticks, term_days)?,
        margin_bps,
    )
}

fn pow10(exponent: u32) -> Result<i128, MathError> {
    10_i128.checked_pow(exponent).ok_or(MathError::Overflow)
}

// The same number with another count of decimals.
pub fn rescale(value: i128, from: u32, to: u32, rounding: Rounding) -> Result<i128, MathError> {
    if to >= from {
        mul_div(value, pow10(to - from)?, 1, rounding)
    } else {
        mul_div(value, 1, pow10(from - to)?, rounding)
    }
}

// Value of collateral in purchase-token base units, rounded down. `price` is whole
// purchase tokens per whole collateral token, scaled by 10^price_decimals.
pub fn collateral_value(
    amount: i128,
    price: i128,
    price_decimals: u32,
    collateral_decimals: u32,
    purchase_decimals: u32,
) -> Result<i128, MathError> {
    let (numerator, denominator) = price_ratio(
        price,
        price_decimals,
        collateral_decimals,
        purchase_decimals,
    )?;
    mul_div_floor(amount, numerator, denominator)
}

// What a buyer pays for collateral: rounds up.
pub fn collateral_cost(
    amount: i128,
    price: i128,
    price_decimals: u32,
    collateral_decimals: u32,
    purchase_decimals: u32,
) -> Result<i128, MathError> {
    let (numerator, denominator) = price_ratio(
        price,
        price_decimals,
        collateral_decimals,
        purchase_decimals,
    )?;
    mul_div_ceil(amount, numerator, denominator)
}

// Collateral that a payment buys.
pub fn collateral_for(
    payment: i128,
    price: i128,
    price_decimals: u32,
    collateral_decimals: u32,
    purchase_decimals: u32,
    rounding: Rounding,
) -> Result<i128, MathError> {
    let (numerator, denominator) = price_ratio(
        price,
        price_decimals,
        collateral_decimals,
        purchase_decimals,
    )?;
    mul_div(payment, denominator, numerator, rounding)
}

// Purchase base units per collateral base unit, as a fraction.
fn price_ratio(
    price: i128,
    price_decimals: u32,
    collateral_decimals: u32,
    purchase_decimals: u32,
) -> Result<(i128, i128), MathError> {
    let divisor_decimals = price_decimals
        .checked_add(collateral_decimals)
        .ok_or(MathError::Overflow)?;
    if purchase_decimals >= divisor_decimals {
        let scaled = price
            .checked_mul(pow10(purchase_decimals - divisor_decimals)?)
            .ok_or(MathError::Overflow)?;
        Ok((scaled, 1))
    } else {
        Ok((price, pow10(divisor_decimals - purchase_decimals)?))
    }
}

const DECAY_ONE: i128 = 1_000_000_000_000;

// MakerDAO's StairstepExponentialDecrease: top x cut^steps, rounded down.
pub fn stairstep_price(top: i128, cut_bps: u32, steps: u64) -> Result<i128, MathError> {
    let mut base = mul_div_floor(DECAY_ONE, i128::from(cut_bps), BPS)?;
    let mut factor = DECAY_ONE;
    let mut left = steps;
    while left > 0 {
        if left & 1 == 1 {
            factor = mul_div_floor(factor, base, DECAY_ONE)?;
        }
        base = mul_div_floor(base, base, DECAY_ONE)?;
        left >>= 1;
    }
    mul_div_floor(top, factor, DECAY_ONE)
}

#[cfg(test)]
mod tests {
    use super::*;

    const USDC: i128 = 10_000_000;
    const MAX_CLASSIC: i128 = i64::MAX as i128;

    #[test]
    fn every_rounding_favours_the_protocol() {
        assert_eq!(
            (mul_div_floor(10, 1, 3), mul_div_ceil(10, 1, 3)),
            (Ok(3), Ok(4))
        );
        assert_eq!(
            (mul_div_floor(10, 3, 5), mul_div_ceil(10, 3, 5)),
            (Ok(6), Ok(6))
        );

        assert_eq!(
            simple_interest(1_000_000, 500, 360, Rounding::Down),
            Ok(50_000)
        );
        let fee_on_a_million = simple_interest(1_000_000 * USDC, 30, 28, Rounding::Up);
        assert_eq!(fee_on_a_million, Ok(2_333_333_334));

        assert_eq!(claim_face(1_000, 333, 7), Ok(1_000));
        assert_eq!(repurchase_price(1_000, 333, 7), Ok(1_001));
        assert_eq!(
            margin_requirement(1_000_000, 500, 360, 10_500),
            Ok(1_102_500)
        );
        assert_eq!((bps_ceil(1_000, 50), bps_ceil(1_001, 50)), (Ok(5), Ok(6)));
        assert_eq!(pro_rata(100, 1, 3), Ok(33));
    }

    #[test]
    fn bad_input_is_an_error_and_nothing_ever_wraps() {
        assert_eq!(mul_div_floor(1, 1, 0), Err(MathError::DivisionByZero));
        assert_eq!(mul_div_floor(-1, 1, 1), Err(MathError::NegativeInput));
        assert_eq!(mul_div_floor(1, -1, 1), Err(MathError::NegativeInput));
        assert_eq!(mul_div_floor(1, 1, -1), Err(MathError::NegativeInput));
        assert_eq!(
            simple_interest(-1, 1, 1, Rounding::Down),
            Err(MathError::NegativeInput)
        );
        assert_eq!(
            collateral_value(-1, 1, 0, 0, 0),
            Err(MathError::NegativeInput)
        );

        assert_eq!(mul_div_floor(i128::MAX, 2, 1), Err(MathError::Overflow));
        assert_eq!(mul_div_ceil(i128::MAX, 1, 2).map(|v| v > 0), Ok(true));
        assert_eq!(
            simple_interest(i128::MAX, 2, 1, Rounding::Down),
            Err(MathError::Overflow)
        );
        let large = i128::MAX / 10_000;
        assert_eq!(
            repurchase_price(large, 8_191, 360),
            Ok(large + mul_div_ceil(large, 8_191, 10_000).unwrap())
        );
        assert_eq!(
            repurchase_price(i128::MAX / 10_000 * 6_000, 8_191, 360),
            Err(MathError::Overflow)
        );
        assert_eq!(
            collateral_value(i128::MAX, 2, 0, 0, 0),
            Err(MathError::Overflow)
        );
        assert_eq!(collateral_value(1, 1, 0, 0, 39), Err(MathError::Overflow));
        assert_eq!(
            collateral_value(1, 1, u32::MAX, 1, 0),
            Err(MathError::Overflow)
        );
    }

    #[test]
    fn collateral_is_valued_across_token_decimals_and_rounded_down() {
        let eur_usd = 108_000_000_000_000;
        assert_eq!(
            collateral_value(10_000_000, eur_usd, 14, 7, 7),
            Ok(10_800_000)
        );
        assert_eq!(
            collateral_value(1_000_000, eur_usd, 14, 6, 7),
            Ok(10_800_000)
        );
        assert_eq!(
            collateral_value(10_000_000, eur_usd, 14, 7, 18),
            Ok(1_080_000_000_000_000_000)
        );
        assert_eq!(collateral_value(5, 3, 0, 0, 2), Ok(1_500));
        assert_eq!(collateral_value(1, 199, 2, 0, 0), Ok(1));

        assert_eq!(rescale(107, 2, 14, Rounding::Up), Ok(107_000_000_000_000));
        assert_eq!(rescale(19_999, 18, 14, Rounding::Down), Ok(1));
        assert_eq!(rescale(10_001, 18, 14, Rounding::Up), Ok(2));
        assert_eq!(rescale(7, 14, 14, Rounding::Down), Ok(7));
        assert_eq!(
            rescale(i128::MAX, 13, 14, Rounding::Down),
            Err(MathError::Overflow)
        );
        assert_eq!(rescale(1, 99, 14, Rounding::Up), Err(MathError::Overflow));
    }

    #[test]
    fn the_largest_classic_asset_amounts_fit() {
        assert_eq!(
            pro_rata(MAX_CLASSIC, MAX_CLASSIC, MAX_CLASSIC),
            Ok(MAX_CLASSIC)
        );
        assert!(collateral_value(MAX_CLASSIC, 108_000_000_000_000, 14, 7, 7).is_ok());
        let ten_million = 10_000_000 * 10_i128.pow(18);
        let value = 10_000_000 * USDC;
        assert_eq!(
            collateral_value(ten_million, 108, 2, 18, 7),
            Ok(value * 108 / 100)
        );
        assert_eq!(
            collateral_value(ten_million, 108_000_000_000_000, 14, 18, 7),
            Ok(value * 108 / 100)
        );
        assert!(margin_requirement(MAX_CLASSIC, 8_190, 3_650, 20_000).is_ok());
    }

    #[test]
    fn a_sale_price_falls_in_steps_and_a_purchase_never_favours_the_buyer() {
        let top = 129_600_000_000_000;
        assert_eq!(stairstep_price(top, 9_900, 0), Ok(top));
        assert_eq!(stairstep_price(top, 9_900, 1), Ok(128_304_000_000_000));
        assert_eq!(stairstep_price(top, 9_900, 2), Ok(127_020_960_000_000));
        assert_eq!(stairstep_price(top, 9_900, u64::MAX), Ok(0));
        assert_eq!(stairstep_price(top, 0, 1), Ok(0));
        let mut last = top;
        for steps in 1..300 {
            let price = stairstep_price(top, 9_900, steps).unwrap();
            assert!(price < last);
            last = price;
        }

        assert_eq!(collateral_cost(1, 199, 2, 0, 0), Ok(2));
        assert_eq!(collateral_cost(10_000_000, top, 14, 7, 7), Ok(12_960_000));
        let buys = |rounding| collateral_for(10, 3, 0, 0, 0, rounding);
        assert_eq!((buys(Rounding::Down), buys(Rounding::Up)), (Ok(3), Ok(4)));
        assert_eq!(
            collateral_for(12_960_000, top, 14, 7, 7, Rounding::Up),
            Ok(10_000_000)
        );
        assert_eq!(
            collateral_for(1, 0, 0, 0, 0, Rounding::Up),
            Err(MathError::DivisionByZero)
        );
    }
}
