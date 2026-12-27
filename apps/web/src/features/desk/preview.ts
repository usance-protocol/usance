const BPS = BigInt(10_000);
const TICKS_PER_UNIT = BigInt(10_000);
const DAYS_PER_YEAR = BigInt(360);
const ZERO = BigInt(0);
const ONE = BigInt(1);

const ceilDiv = (value: bigint, by: bigint) => (value + by - ONE) / by;

export function bpsCeil(amount: bigint, bps: number): bigint {
  return ceilDiv(amount * BigInt(bps), BPS);
}

export function interest(
  principal: bigint,
  rateTicks: number,
  termDays: number,
  up: boolean
): bigint {
  const numerator = principal * BigInt(rateTicks) * BigInt(termDays);
  const denominator = TICKS_PER_UNIT * DAYS_PER_YEAR;
  return up ? ceilDiv(numerator, denominator) : numerator / denominator;
}

export const repurchasePrice = (principal: bigint, rateTicks: number, termDays: number) =>
  principal + interest(principal, rateTicks, termDays, true);

export const claimFace = (principal: bigint, rateTicks: number, termDays: number) =>
  principal + interest(principal, rateTicks, termDays, false);

export const marginRequirement = (
  principal: bigint,
  rateTicks: number,
  termDays: number,
  marginBps: number
) => bpsCeil(repurchasePrice(principal, rateTicks, termDays), marginBps);

export const servicingFee = (principal: bigint, feeBps: number, termDays: number) =>
  ceilDiv(principal * BigInt(feeBps) * BigInt(termDays), BPS * DAYS_PER_YEAR);

export interface Price {
  value: bigint;
  decimals: number;
}

function ratio(
  price: Price,
  collateralDecimals: number,
  purchaseDecimals: number
): [bigint, bigint] {
  const divisor = price.decimals + collateralDecimals;
  return purchaseDecimals >= divisor
    ? [price.value * BigInt(10) ** BigInt(purchaseDecimals - divisor), ONE]
    : [price.value, BigInt(10) ** BigInt(divisor - purchaseDecimals)];
}

export function collateralValue(
  amount: bigint,
  price: Price,
  collateralDecimals: number,
  purchaseDecimals: number
): bigint {
  const [numerator, denominator] = ratio(price, collateralDecimals, purchaseDecimals);
  return (amount * numerator) / denominator;
}

export function collateralFor(
  value: bigint,
  price: Price,
  collateralDecimals: number,
  purchaseDecimals: number
): bigint {
  const [numerator, denominator] = ratio(price, collateralDecimals, purchaseDecimals);
  if (numerator === ZERO) throw new Error("the oracle price is zero");
  return ceilDiv(value * denominator, numerator);
}

export interface Terms {
  termDays: number;
  bondBps: number;
  initialMarginBps: number;
  maintenanceMarginBps: number;
  servicingFeeBps: number;
  rateCapTicks: number;
}

export function lendPreview(amount: bigint, minRateTicks: number, terms: Terms) {
  const bond = bpsCeil(amount, terms.bondBps);
  return { bond, total: amount + bond, faceAtMin: claimFace(amount, minRateTicks, terms.termDays) };
}

export function borrowPreview(
  amount: bigint,
  maxRateTicks: number,
  terms: Terms,
  price: Price,
  decimals: { collateral: number; purchase: number }
) {
  const required = marginRequirement(
    amount,
    terms.rateCapTicks,
    terms.termDays,
    terms.initialMarginBps
  );
  const collateral = collateralFor(required, price, decimals.collateral, decimals.purchase);
  const owedAtMax = repurchasePrice(amount, maxRateTicks, terms.termDays);
  const fee = servicingFee(amount, terms.servicingFeeBps, terms.termDays);
  return {
    required,
    collateral,
    owedAtMax,
    fee,
    bond: bpsCeil(amount, terms.bondBps),
    receive: amount - fee,
  };
}

export function salePrice(
  debt: bigint,
  collateral: bigint,
  maintenanceBps: number,
  decimals: { collateral: number; purchase: number },
  priceDecimals: number
): bigint {
  if (collateral === ZERO) return ZERO;
  const needed = bpsCeil(debt, maintenanceBps);
  return ceilDiv(
    needed * BigInt(10) ** BigInt(priceDecimals + decimals.collateral),
    collateral * BigInt(10) ** BigInt(decimals.purchase)
  );
}

export function margin(collateralValueNow: bigint, debt: bigint): number | null {
  if (debt === ZERO) return null;
  return Number((collateralValueNow * BPS) / debt) / 100;
}

export function collateralCost(
  amount: bigint,
  price: Price,
  collateralDecimals: number,
  purchaseDecimals: number
): bigint {
  const [numerator, denominator] = ratio(price, collateralDecimals, purchaseDecimals);
  return ceilDiv(amount * numerator, denominator);
}

export type Purchase =
  | { ok: true; collateral: bigint; paid: bigint }
  | { ok: false; reason: "LeavesDust" | "InvalidAmount" };

export function purchase(
  sale: { target: bigint; lot: bigint },
  price: Price,
  decimals: { collateral: number; purchase: number },
  maxAmount: bigint,
  dust: bigint
): Purchase {
  const [numerator, denominator] = ratio(price, decimals.collateral, decimals.purchase);
  if (numerator === ZERO) throw new Error("the sale price is zero");
  const buysUp = (payment: bigint) => ceilDiv(payment * denominator, numerator);
  const buysDown = (payment: bigint) => (payment * denominator) / numerator;
  let collateral = sale.lot < maxAmount ? sale.lot : maxAmount;
  let paid = collateralCost(collateral, price, decimals.collateral, decimals.purchase);
  if (paid > sale.target) {
    paid = sale.target;
    collateral = buysUp(paid);
  } else if (collateral < sale.lot && paid < sale.target && sale.target - paid < dust) {
    if (sale.target <= dust) return { ok: false, reason: "LeavesDust" };
    paid = sale.target - dust;
    collateral = buysDown(paid);
  }
  if (collateral <= ZERO || paid <= ZERO) return { ok: false, reason: "InvalidAmount" };
  return { ok: true, collateral, paid };
}
