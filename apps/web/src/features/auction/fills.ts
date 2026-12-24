import type { Outcome } from "./clearing";

export function offerFill(outcome: Outcome, tick: number, amount: number): number {
  if (outcome.kind !== "cleared") return 0;
  const margin = outcome.offerMarginal;
  if (tick < margin.tick) return amount;
  if (tick > margin.tick) return 0;
  return Math.floor((amount * margin.fill) / margin.total);
}

export function bidFill(outcome: Outcome, tick: number, amount: number): number {
  if (outcome.kind !== "cleared") return 0;
  const margin = outcome.bidMarginal;
  if (tick > margin.tick) return amount;
  if (tick < margin.tick) return 0;
  return Math.floor((amount * margin.fill) / margin.total);
}
