import type { TenorRate } from "./types";

export function latestRate(tenor: TenorRate): number | null {
  return tenor.history.at(-1)?.rateBp ?? null;
}

export function rateChange(tenor: TenorRate): number | null {
  const last = tenor.history.at(-1);
  const before = tenor.history.at(-2);
  return last === undefined || before === undefined ? null : last.rateBp - before.rateBp;
}

export function emptyTenors(terms: readonly number[]): TenorRate[] {
  return terms.map((termDays) => ({ termDays, rateBp: null, history: [], next: null }));
}
