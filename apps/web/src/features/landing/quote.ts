const BPS = BigInt(10000);
const YEAR = BigInt(360);

const ceilDiv = (value: bigint, by: bigint) => (value + by - BigInt(1)) / by;

export function borrowerFee(principal: bigint, feeBps: number, termDays: number): bigint {
  return ceilDiv(principal * BigInt(feeBps) * BigInt(termDays), BPS * YEAR);
}

export function collateralRequired(repay: bigint, marginBps: number): bigint {
  return ceilDiv(repay * BigInt(marginBps), BPS);
}
