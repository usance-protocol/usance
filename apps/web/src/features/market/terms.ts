import type { ListedMarket } from "./types";

export const borrowShare = (initialMarginBps: number) =>
  `${(Math.floor(100_000_000 / initialMarginBps) / 100).toFixed(2)} %`;

export const saleLine = (maintenanceMarginBps: number) => `${maintenanceMarginBps / 100} %`;

export const yearlyFee = (servicingFeeBps: number) => `${(servicingFeeBps / 100).toFixed(2)} %`;

export interface CollateralTerms {
  code: string;
  name: string;
  standIn: boolean;
  termDays: number[];
  borrowUpTo: string;
  soldBelow: string;
  fee: string;
  paused: boolean;
}

export function termsByCollateral(markets: readonly ListedMarket[]): CollateralTerms[] {
  const rows = new Map<string, CollateralTerms>();
  for (const market of markets) {
    const row = rows.get(market.code);
    if (row) {
      row.termDays = [...row.termDays, market.termDays].sort((a, b) => a - b);
      row.paused = row.paused && market.paused;
      continue;
    }
    rows.set(market.code, {
      code: market.code,
      name: market.name,
      standIn: market.standIn,
      termDays: [market.termDays],
      borrowUpTo: borrowShare(market.initialMarginBps),
      soldBelow: saleLine(market.maintenanceMarginBps),
      fee: yearlyFee(market.servicingFeeBps),
      paused: market.paused,
    });
  }
  return [...rows.values()];
}
