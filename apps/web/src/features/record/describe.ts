import type { AuctionRow, Phase, RateRecord } from "./types";

export type Timed = { phase: Phase; commitStart: number; commitEnd: number; revealEnd: number };

export type Tone = "accent" | "good" | "warn" | "bad" | "plain";

const PHASES: Record<Phase, { label: string; tone: Tone; note: string }> = {
  Pending: { label: "Opens soon", tone: "plain", note: "Orders open at the start time." },
  Commit: { label: "Taking orders", tone: "accent", note: "Sealed orders are open." },
  Reveal: { label: "Revealing", tone: "warn", note: "Orders are being opened." },
  Clearable: { label: "Clearing", tone: "warn", note: "Reveals are over; one call sets the rate." },
  Cleared: { label: "Cleared", tone: "good", note: "One rate set; the loans are running." },
  Failed: {
    label: "Did not clear",
    tone: "bad",
    note: "Too little matched; every deposit is returned.",
  },
  Cancelled: {
    label: "Cancelled",
    tone: "plain",
    note: "Stopped before it cleared; every deposit is returned.",
  },
};

export function phaseInfo(phase: Phase): { label: string; tone: Tone; note: string } {
  return PHASES[phase];
}

export function isLive(phase: Phase): boolean {
  return phase === "Pending" || phase === "Commit" || phase === "Reveal" || phase === "Clearable";
}

export function marketName(row: Pick<AuctionRow, "collateral" | "termDays">): string {
  return `${row.collateral.code} ${row.termDays}-day`;
}

export function nextDeadline(row: Timed): { label: string; at: number } | null {
  if (row.phase === "Pending") return { label: "Orders open in", at: row.commitStart };
  if (row.phase === "Commit") return { label: "Orders close in", at: row.commitEnd };
  if (row.phase === "Reveal") return { label: "Reveals close in", at: row.revealEnd };
  return null;
}

export function splitAuctions<T extends { id: number; phase: Phase; commitEnd: number }>(
  rows: readonly T[]
): { live: T[]; past: T[] } {
  const live = rows
    .filter((row) => isLive(row.phase))
    .sort((a, b) => a.commitEnd - b.commitEnd || a.id - b.id);
  const past = rows.filter((row) => !isLive(row.phase)).sort((a, b) => b.id - a.id);
  return { live, past };
}

export function ratesCsv(termDays: number, records: readonly RateRecord[]): string {
  const lines = ["auction_id,term_days,collateral,rate_percent,matched_usdc_units,reveal_end_utc"];
  for (const record of records) {
    lines.push(
      [
        record.auctionId,
        termDays,
        record.collateral,
        (record.rateBp / 100).toFixed(2),
        record.matched.toString(),
        new Date(record.revealEnd * 1000).toISOString(),
      ].join(",")
    );
  }
  return `${lines.join("\n")}\n`;
}

export function ratesJson(termDays: number, records: readonly RateRecord[]) {
  return {
    termDays,
    unit: { rate: "percent a year, actual/360", matched: "USDC base units, 7 decimals" },
    records: records.map((record) => ({
      auctionId: record.auctionId,
      collateral: record.collateral,
      ratePercent: (record.rateBp / 100).toFixed(2),
      matched: record.matched.toString(),
      revealEnd: new Date(record.revealEnd * 1000).toISOString(),
    })),
  };
}

const AUCTION_ID = /^(0|[1-9]\d{0,9})$/;
const MAX_ID = 0xffff_ffff;

export function auctionId(raw: string): number | null {
  if (!AUCTION_ID.test(raw)) return null;
  const id = Number(raw);
  return id <= MAX_ID ? id : null;
}

export function bpsText(bps: number): string {
  return bps % 100 === 0 ? `${bps / 100}%` : `${(bps / 100).toFixed(2)}%`;
}

export type StepState = "done" | "now" | "next" | "skipped";

export interface Step {
  label: string;
  at: number;
  state: StepState;
}

const ORDER: Record<Phase, number> = {
  Pending: 0,
  Commit: 1,
  Reveal: 2,
  Clearable: 3,
  Cleared: 4,
  Failed: 3,
  Cancelled: 3,
};

export function timeline(row: Timed, maturity: number): Step[] {
  const at = ORDER[row.phase];
  const steps = [
    { label: "Orders open", at: row.commitStart },
    { label: "Orders close, reveals open", at: row.commitEnd },
    { label: "Reveals close", at: row.revealEnd },
    { label: "Loans end", at: maturity },
  ];
  return steps.map((step, index) => ({ ...step, state: stepState(row.phase, index, at) }));
}

function stepState(phase: Phase, index: number, at: number): StepState {
  if (phase === "Cancelled") return index === 0 ? "done" : "skipped";
  if (index === 3) {
    if (phase === "Cleared") return "now";
    if (phase === "Failed") return "skipped";
    return "next";
  }
  if (index < at) return "done";
  return index === at ? "now" : "next";
}

export function ruleText(rule: { lookbackSeconds: number; minAuctions: number }): string {
  const days = Math.round(rule.lookbackSeconds / 86_400);
  const auctions =
    rule.minAuctions === 1 ? "1 cleared auction" : `${rule.minAuctions} cleared auctions`;
  return `It needs at least ${auctions} in the last ${days} ${days === 1 ? "day" : "days"}.`;
}

export function rateDataset(site: string, termDays: number) {
  const page = new URL(`/rates/${termDays}`, site).toString();
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Usance ${termDays}-day clearing rates on Stellar Testnet`,
    description: `Every cleared ${termDays}-day Usance auction on Stellar Testnet: auction, collateral, clearing rate, amount matched and the time reveals closed. Read from the auction contract.`,
    url: page,
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: "Usance", url: site },
    variableMeasured: ["clearing rate", "amount matched", "reveal end"],
    distribution: [
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${page}/data.csv` },
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${page}/data.json`,
      },
    ],
  };
}

export function listedTerm(raw: string, terms: readonly number[]): number | null {
  if (!/^[1-9]\d{0,2}$/.test(raw)) return null;
  const term = Number(raw);
  return terms.includes(term) ? term : null;
}
