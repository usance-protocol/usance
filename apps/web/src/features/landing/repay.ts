const BPS = BigInt(10000);
const DAYS_PER_YEAR = BigInt(360);
const ONE = BigInt(1);

function interestScaled(principal: bigint, rateBp: number, termDays: number): bigint {
  return principal * BigInt(rateBp) * BigInt(termDays);
}

export function borrowerDebt(principal: bigint, rateBp: number, termDays: number): bigint {
  const scale = BPS * DAYS_PER_YEAR;
  return principal + (interestScaled(principal, rateBp, termDays) + scale - ONE) / scale;
}

export function lenderFace(principal: bigint, rateBp: number, termDays: number): bigint {
  return principal + interestScaled(principal, rateBp, termDays) / (BPS * DAYS_PER_YEAR);
}

export const usdc = (value: bigint) => value.toLocaleString("en-US");
