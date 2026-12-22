import { dueSlot, type TrackedCalendar } from "./calendar.js";
import { hasSeries, type Tracked } from "./market.js";

export type Job =
  | { kind: "startLiquidation"; seriesId: number; borrower: string }
  | { kind: "restartLiquidation"; seriesId: number; saleId: number }
  | { kind: "writeOff"; seriesId: number; saleId: number }
  | { kind: "openScheduled"; scheduleId: number; slot: number }
  | { kind: "clear"; auctionId: number }
  | { kind: "record"; auctionId: number }
  | { kind: "settle"; auctionId: number; orderId: number }
  | { kind: "refund"; auctionId: number; orderId: number };

const ORDER: Record<Job["kind"], number> = {
  startLiquidation: 0,
  restartLiquidation: 1,
  writeOff: 2,
  openScheduled: 3,
  clear: 4,
  record: 5,
  settle: 6,
  refund: 7,
};

export function isUrgent(job: Job): boolean {
  return job.kind === "startLiquidation" || job.kind === "restartLiquidation";
}

export function key(job: Job): string {
  switch (job.kind) {
    case "startLiquidation":
      return `${job.kind}:${job.seriesId}:${job.borrower}`;
    case "restartLiquidation":
    case "writeOff":
      return `${job.kind}:${job.seriesId}:${job.saleId}`;
    case "openScheduled":
      return `${job.kind}:${job.scheduleId}:${job.slot}`;
    case "clear":
    case "record":
      return `${job.kind}:${job.auctionId}`;
    case "settle":
    case "refund":
      return `${job.kind}:${job.auctionId}:${job.orderId}`;
  }
}

export function plan(
  market: Iterable<Tracked>,
  calendars: Iterable<TrackedCalendar>,
  now: bigint
): Job[] {
  const jobs: Job[] = [];
  for (const entry of market) {
    jobs.push(...forAuction(entry, now));
  }
  for (const calendar of calendars) {
    const slot = dueSlot(calendar, now);
    if (slot !== null) {
      jobs.push({ kind: "openScheduled", scheduleId: calendar.view.id, slot });
    }
  }
  return jobs.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || compareIds(a, b));
}

function forAuction(entry: Tracked, now: bigint): Job[] {
  const { auction } = entry;
  const auctionId = auction.id;
  if (auction.status === "Open") {
    return now >= auction.revealEnd ? [{ kind: "clear", auctionId }] : [];
  }
  const jobs: Job[] = [];
  for (const order of entry.orders.values()) {
    const orderId = order.id;
    if (auction.status !== "Cleared") {
      if (order.status !== "Refunded") {
        jobs.push({ kind: "refund", auctionId, orderId });
      }
    } else if (order.status === "Revealed") {
      jobs.push({ kind: "settle", auctionId, orderId });
    } else if (order.status === "Committed" || order.status === "Voided") {
      jobs.push({ kind: "refund", auctionId, orderId });
    }
  }
  if (!hasSeries(auction)) {
    return jobs;
  }
  if (!entry.recorded) {
    jobs.push({ kind: "record", auctionId });
  }
  for (const borrower of entry.obligations) {
    jobs.push({ kind: "startLiquidation", seriesId: auctionId, borrower });
  }
  for (const sale of entry.sales.values()) {
    const saleId = sale.id;
    if (sale.needsRestart) {
      jobs.push({ kind: "restartLiquidation", seriesId: auctionId, saleId });
    }
    jobs.push({ kind: "writeOff", seriesId: auctionId, saleId });
  }
  return jobs;
}

function compareIds(a: Job, b: Job): number {
  return key(a).localeCompare(key(b), "en", { numeric: true });
}
