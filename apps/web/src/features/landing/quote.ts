const BPS = BigInt(10000);
const YEAR = BigInt(360);

const ceilDiv = (value: bigint, by: bigint) => (value + by - BigInt(1)) / by;

export function borrowerFee(principal: bigint, feeBps: number, termDays: number): bigint {
  return ceilDiv(principal * BigInt(feeBps) * BigInt(termDays), BPS * YEAR);
}

export function collateralRequired(repay: bigint, marginBps: number): bigint {
  return ceilDiv(repay * BigInt(marginBps), BPS);
}

export function weightedMedian(rates: number[], weights: number[]): number {
  const pairs = rates
    .map((rate, index) => ({ rate, weight: weights[index] ?? 0 }))
    .sort((a, b) => a.rate - b.rate);
  const half = pairs.reduce((sum, pair) => sum + pair.weight, 0) / 2;
  let running = 0;
  for (const pair of pairs) {
    running += pair.weight;
    if (running >= half) return pair.rate;
  }
  return pairs.at(-1)?.rate ?? 0;
}
