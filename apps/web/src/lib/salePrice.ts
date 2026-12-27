const BPS = BigInt(10_000);
const DECAY_ONE = BigInt(1_000_000_000_000);

function mulDivFloor(x: bigint, y: bigint, denominator: bigint): bigint {
  return (x * y) / denominator;
}

export function stairstepPrice(top: bigint, cutBps: number, steps: bigint): bigint {
  let base = mulDivFloor(DECAY_ONE, BigInt(cutBps), BPS);
  let factor = DECAY_ONE;
  let left = steps;
  while (left > BigInt(0)) {
    if ((left & BigInt(1)) === BigInt(1)) factor = mulDivFloor(factor, base, DECAY_ONE);
    base = mulDivFloor(base, base, DECAY_ONE);
    left >>= BigInt(1);
  }
  return mulDivFloor(top, factor, DECAY_ONE);
}

export function salePriceAt(
  sale: { top: bigint; started: number },
  rules: { cutBps: number; step: bigint; tail: bigint; cuspBps: number },
  now: number
): { value: bigint; needsRestart: boolean } {
  if (rules.step <= BigInt(0)) throw new Error("a sale's price step must be positive");
  const elapsed = BigInt(Math.max(0, now - sale.started));
  const value = stairstepPrice(sale.top, rules.cutBps, elapsed / rules.step);
  const lowest = mulDivFloor(sale.top, BigInt(rules.cuspBps), BPS);
  return {
    value,
    needsRestart: elapsed > rules.tail || value < lowest || value === BigInt(0),
  };
}
