import type { Account, Calendar, Market, Series } from "@usance/api-schema";
import { tokenOf } from "@/config/testnet";
import { slotsBetween, type ScheduledSlot } from "./slots";

const DAY = 86_400;

export interface ScheduleRow {
  calendar: Calendar;
  market: Market | undefined;
  code: string;
  term: number;
}

export function rowsOf(calendars: Calendar[], markets: Market[]): ScheduleRow[] {
  return calendars
    .map((calendar) => ({
      calendar,
      market: markets.find(
        (item) =>
          item.collateral === calendar.schedule.collateral_token &&
          item.termDays === calendar.schedule.term_days
      ),
      code: tokenOf(calendar.schedule.collateral_token).code,
      term: calendar.schedule.term_days,
    }))
    .sort((a, b) => a.term - b.term || a.code.localeCompare(b.code));
}

export interface Opening {
  row: ScheduleRow;
  slot: ScheduledSlot;
}

export function nextOpening(row: ScheduleRow, now: number): ScheduledSlot | undefined {
  return slotsBetween(row.calendar, {
    now,
    from: now,
    to: now + 30 * DAY,
    paused: row.market?.paused ?? false,
  }).find((slot) => slot.commitStart > now && slot.state !== "missed");
}

export function openingsByTerm(
  rows: ScheduleRow[],
  now: number
): { term: number; at: number; openings: Opening[] }[] {
  const next = rows
    .map((row) => ({ row, slot: nextOpening(row, now) }))
    .filter((item): item is Opening => item.slot !== undefined);
  const terms = [...new Set(next.map((item) => item.row.term))].sort((a, b) => a - b);
  return terms.map((term) => {
    const mine = next.filter((item) => item.row.term === term);
    const at = Math.min(...mine.map((item) => item.slot.commitStart));
    return { term, at, openings: mine.filter((item) => item.slot.commitStart === at) };
  });
}

export interface MyDate {
  key: string;
  what: string;
  at: number;
  maturity: number;
  kind: "repay" | "redeem";
}

export function myDates(account: Account, series: Series[]): MyDate[] {
  const known = new Map(series.map((item) => [item.id, item]));
  const dates: MyDate[] = [];
  for (const loan of account.obligations) {
    const found = known.get(loan.seriesId);
    if (found === undefined || loan.status !== "Open") continue;
    dates.push({
      key: `repay-${loan.seriesId}`,
      what: `Repay loan ${loan.seriesId} (${tokenOf(found.params.collateral_token).code})`,
      at: Number(found.params.window_end),
      maturity: Number(found.params.maturity),
      kind: "repay",
    });
  }
  for (const claim of account.claims) {
    const found = known.get(claim.seriesId);
    if (found === undefined || BigInt(claim.balance) === BigInt(0)) continue;
    dates.push({
      key: `redeem-${claim.seriesId}`,
      what: `Redeem claims in series ${claim.seriesId}`,
      at: Number(found.params.window_end),
      maturity: Number(found.params.maturity),
      kind: "redeem",
    });
  }
  return dates.sort((a, b) => a.at - b.at);
}
