import { dueSlot, type TrackedCalendar } from "./calendar.js";
import { hasSeries, orderName, type OrderRef, type Tracked } from "./market.js";

export type Job =
  | { kind: "startLiquidation"; seriesId: number; borrower: string }
  | { kind: "restartLiquidation"; seriesId: number; saleId: number }
  | { kind: "writeOff"; seriesId: number; saleId: number }
  | { kind: "openScheduled"; scheduleId: number; slot: number }
  | { kind: "clear"; auctionId: number }
  | { kind: "record"; auctionId: number }
  | { kind: "settle"; auctionId: number; order: OrderRef }
  | { kind: "refund"; auctionId: number; order: OrderRef }
  | { kind: "reveal"; auctionId: number; order: OrderRef; rateTick: number; salt: string }
  | { kind: "commitQueued"; lender: string; scheduleId: number; slot: number }
  | { kind: "collect"; auctionId: number; commitment: string }
  | { kind: "redeemMatured"; lender: string; seriesId: number };

const ORDER: Record<Job["kind"], number> = {
  startLiquidation: 0,
  restartLiquidation: 1,
  writeOff: 2,
  openScheduled: 3,
  reveal: 4,
  commitQueued: 5,
  clear: 6,
  record: 7,
  collect: 8,
  settle: 9,
  refund: 10,
  redeemMatured: 11,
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
    case "reveal":
      return `${job.kind}:${job.auctionId}:${orderName(job.order)}`;
    case "collect":
      return `${job.kind}:${job.auctionId}:${job.commitment}`;
    case "commitQueued":
      return `${job.kind}:${job.scheduleId}:${job.slot}:${job.lender}`;
    case "redeemMatured":
      return `${job.kind}:${job.seriesId}:${job.lender}`;
  }
}

export function plan(
  market: Iterable<Tracked>,
  calendars: Iterable<TrackedCalendar>,
  now: bigint,
  prepared: Job[] = [],
  vault: string | null = null
): Job[] {
  const jobs: Job[] = [...prepared];
  for (const entry of market) {
    jobs.push(...forAuction(entry, now, vault));
  }
  for (const calendar of calendars) {
    const slot = dueSlot(calendar, now);
    if (slot !== null) {
      jobs.push({ kind: "openScheduled", scheduleId: calendar.view.id, slot });
    }
  }
  return jobs.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || compareIds(a, b));
}

function forAuction(entry: Tracked, now: bigint, vault: string | null): Job[] {
  const { auction } = entry;
  const auctionId = auction.id;
  if (auction.status === "Open") {
    return now >= auction.revealEnd ? [{ kind: "clear", auctionId }] : [];
  }
  const jobs: Job[] = [];
  for (const order of entry.orders.values()) {
    const ref = { owner: order.owner, commitment: order.commitment };
    if (vault !== null && order.owner === vault) {
      if (entry.vaultOpen.has(order.commitment)) {
        jobs.push({ kind: "collect", auctionId, commitment: order.commitment });
      }
      continue;
    }
    if (auction.status !== "Cleared") {
      if (order.status !== "Refunded") {
        jobs.push({ kind: "refund", auctionId, order: ref });
      }
    } else if (order.status === "Revealed") {
      jobs.push({ kind: "settle", auctionId, order: ref });
    } else if (order.status === "Committed" || order.status === "Voided") {
      jobs.push({ kind: "refund", auctionId, order: ref });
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
