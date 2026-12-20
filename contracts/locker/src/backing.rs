use soroban_sdk::contracttype;
use usance_math::{mul_div_ceil, mul_div_floor, MathError};

// What the locker has recorded as collateral in a token, and what it really holds. They
// differ only when the issuer has taken tokens back; every recorded unit then counts for less.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Backing {
    pub recorded: i128,
    pub balance: i128,
}

impl Backing {
    pub fn is_short(&self) -> bool {
        self.balance < self.recorded
    }

    pub fn tokens(&self, units: i128) -> Result<i128, MathError> {
        if self.is_short() {
            mul_div_floor(units, self.balance, self.recorded)
        } else {
            Ok(units)
        }
    }

    // The units that `tokens` use up. Rounds up, so a payment never thins what is left.
    pub fn units(&self, tokens: i128) -> Result<i128, MathError> {
        if self.is_short() {
            mul_div_ceil(tokens, self.recorded, self.balance)
        } else {
            Ok(tokens)
        }
    }
}
