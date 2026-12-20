use usance_interfaces::locker::{LiquidationParams, SeriesParams};
use usance_math::{collateral_cost, collateral_for, mul_div_floor, stairstep_price, Rounding};

use crate::{
    errors::Error,
    types::{Purchase, Sale, SalePrice},
};

const BPS: i128 = 10_000;

pub fn price_at(sale: &Sale, params: &LiquidationParams, now: u64) -> Result<SalePrice, Error> {
    let elapsed = now.saturating_sub(sale.started);
    let value = stairstep_price(sale.top, params.cut_bps, elapsed / params.step)?;
    let lowest = mul_div_floor(sale.top, i128::from(params.cusp_bps), BPS)?;
    Ok(SalePrice {
        value,
        decimals: sale.price_decimals,
        needs_restart: elapsed > params.tail || value < lowest || value == 0,
    })
}

// MakerDAO's `take`: never above the target, and never leaving a target under the dust floor.
pub fn purchase(
    sale: &Sale,
    params: &SeriesParams,
    lot: i128,
    price: i128,
    max_amount: i128,
) -> Result<Purchase, Error> {
    let buys = |payment, rounding| {
        collateral_for(
            payment,
            price,
            sale.price_decimals,
            params.collateral_decimals,
            params.purchase_decimals,
            rounding,
        )
    };
    let dust = params.liquidation.dust;
    let mut collateral = lot.min(max_amount);
    let mut paid = collateral_cost(
        collateral,
        price,
        sale.price_decimals,
        params.collateral_decimals,
        params.purchase_decimals,
    )?;
    if paid > sale.target {
        paid = sale.target;
        collateral = buys(paid, Rounding::Up)?;
    } else if collateral < lot && paid < sale.target && sale.target - paid < dust {
        if sale.target <= dust {
            return Err(Error::LeavesDust);
        }
        paid = sale.target - dust;
        collateral = buys(paid, Rounding::Down)?;
    }
    if collateral <= 0 || paid <= 0 {
        return Err(Error::InvalidAmount);
    }
    Ok(Purchase { collateral, paid })
}
