const BPS = BigInt(10000);
const DAYS_PER_YEAR = BigInt(360);

export function repayment(principal: bigint, rateBp: number, termDays: number): bigint {
  const interest = (principal * BigInt(rateBp) * BigInt(termDays)) / (BPS * DAYS_PER_YEAR);
  return principal + interest;
}

export const usdc = (value: bigint) => value.toLocaleString("en-US");
