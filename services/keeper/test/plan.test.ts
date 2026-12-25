import { describe, expect, it } from "vitest";

import {
  isDone,
  tracked,
  type AuctionView,
  type OrderView,
  type Tracked,
} from "../src/domain/market.js";
import type { CalendarView, TrackedCalendar } from "../src/domain/calendar.js";
import { plan } from "../src/domain/plan.js";

const REVEAL_END = 1_000n;

function auction(changes: Partial<AuctionView> = {}): AuctionView {
  return {
    id: 0,
    status: "Open",
    origin: null,
    commitStart: 0n,
    commitEnd: 500n,
    revealEnd: REVEAL_END,
    nextOrderId: 0,
    matched: 0n,
    purchase: "CUSD",
    collateral: "CCOL",
    termDays: 7,
    ...changes,
  };
}

function order(id: number, changes: Partial<OrderView> = {}): OrderView {
  return { id, side: "Offer", status: "Revealed", owner: `G${id}`, commitment: "", ...changes };
}

function market(view: AuctionView, orders: OrderView[] = []): Tracked {
  const entry = tracked({ ...view, nextOrderId: Math.max(view.nextOrderId, orders.length) });
  for (const item of orders) {
    entry.orders.set(item.id, item);
  }
  return entry;
}

describe("plan", () => {
  it("clears at the reveal end and not a second before", () => {
    const entry = market(auction());
    expect(plan([entry], [], REVEAL_END - 1n)).toEqual([]);
    expect(plan([entry], [], REVEAL_END)).toEqual([{ kind: "clear", auctionId: 0 }]);
  });

  it("settles revealed orders and refunds the ones that can no longer trade", () => {
    const entry = market(auction({ status: "Cleared", matched: 0n }), [
      order(0, { status: "Revealed" }),
      order(1, { status: "Committed" }),
      order(2, { status: "Voided", side: "Bid" }),
      order(3, { status: "Settled" }),
      order(4, { status: "Refunded" }),
    ]);
    expect(plan([entry], [], REVEAL_END)).toEqual([
      { kind: "settle", auctionId: 0, orderId: 0 },
      { kind: "refund", auctionId: 0, orderId: 1 },
      { kind: "refund", auctionId: 0, orderId: 2 },
    ]);
  });

  it("refunds every unrefunded order of a failed or cancelled auction", () => {
    for (const status of ["Failed", "Cancelled"] as const) {
      const entry = market(auction({ status }), [
        order(0, { status: "Revealed" }),
        order(1, { status: "Committed" }),
        order(2, { status: "Refunded" }),
      ]);
      expect(plan([entry], [], REVEAL_END)).toEqual([
        { kind: "refund", auctionId: 0, orderId: 0 },
        { kind: "refund", auctionId: 0, orderId: 1 },
      ]);
    }
  });

  it("puts liquidations first, then sales, clearing, the rate, settlement and refunds", () => {
    const loan = market(auction({ id: 1, status: "Cleared", matched: 5n }), [
      order(0, { status: "Revealed" }),
      order(1, { status: "Committed" }),
    ]);
    loan.obligations.add("GBORROWER");
    loan.sales.set(0, { id: 0, needsRestart: true });
    const due = market(auction({ id: 2 }));
    expect(plan([due, loan], [], REVEAL_END).map((job) => job.kind)).toEqual([
      "startLiquidation",
      "restartLiquidation",
      "writeOff",
      "clear",
      "record",
      "settle",
      "refund",
    ]);
  });

  it("orders ids as numbers, so order 10 comes after order 2", () => {
    const orders = [10, 2, 1].map((id) => order(id, { status: "Revealed" }));
    const entry = market(auction({ status: "Cleared", nextOrderId: 11 }), orders);
    expect(
      plan([entry], [], REVEAL_END).map((job) => ("orderId" in job ? job.orderId : -1))
    ).toEqual([1, 2, 10]);
  });
});

describe("isDone", () => {
  const settled = [order(0, { status: "Settled" }), order(1, { status: "Settled", side: "Bid" })];

  function finished(): Tracked {
    const entry = market(auction({ status: "Cleared", matched: 5n }), settled);
    entry.series = { id: 0, claimToken: "CCLAIM", nextSaleId: 1, openSales: 0, windowEnd: 0n };
    entry.recorded = true;
    return entry;
  }

  it("keeps an auction until every order is final, the rate is recorded and no loan or sale is open", () => {
    expect(isDone(finished())).toBe(true);

    const unread = finished();
    unread.auction = { ...unread.auction, nextOrderId: 3 };
    expect(isDone(unread)).toBe(false);

    const unrecorded = finished();
    unrecorded.recorded = false;
    expect(isDone(unrecorded)).toBe(false);

    const owing = finished();
    owing.obligations.add("GBORROWER");
    expect(isDone(owing)).toBe(false);

    const selling = finished();
    selling.series = { id: 0, claimToken: "CCLAIM", nextSaleId: 1, openSales: 1, windowEnd: 0n };
    expect(isDone(selling)).toBe(false);

    const unseen = finished();
    unseen.series = null;
    expect(isDone(unseen)).toBe(false);

    const open = market(auction({ status: "Cleared", matched: 5n }), [
      ...settled,
      order(2, { status: "Revealed" }),
    ]);
    expect(isDone(open)).toBe(false);
  });

  it("drops a failed auction once every order is refunded, and never an open one", () => {
    expect(isDone(market(auction({ status: "Failed" }), [order(0, { status: "Refunded" })]))).toBe(
      true
    );
    expect(isDone(market(auction({ status: "Failed" }), [order(0, { status: "Committed" })]))).toBe(
      false
    );
    expect(isDone(market(auction()))).toBe(false);
  });
});

function calendar(changes: Partial<CalendarView> = {}, nextSlot = 0): TrackedCalendar {
  return {
    view: {
      id: 4,
      purchase: "CUSD",
      collateral: "CCOL",
      termDays: 7,
      firstCommitStart: 10_000n,
      every: 1_000n,
      openAhead: 100n,
      slots: 3,
      ended: false,
      ...changes,
    },
    nextSlot,
  };
}

describe("calendars", () => {
  it("opens a slot from its opening second and not a second before", () => {
    expect(plan([], [calendar()], 9_899n)).toEqual([]);
    expect(plan([], [calendar()], 9_900n)).toEqual([
      { kind: "openScheduled", scheduleId: 4, slot: 0 },
    ]);
  });

  it("skips a slot whose commit window has started and never opens past the last slot", () => {
    expect(plan([], [calendar()], 10_000n)).toEqual([]);
    expect(plan([], [calendar()], 10_900n)).toEqual([
      { kind: "openScheduled", scheduleId: 4, slot: 1 },
    ]);
    expect(plan([], [calendar({}, 3)], 9_900n)).toEqual([]);
    expect(plan([], [calendar()], 12_000n)).toEqual([]);
  });

  it("asks for the next slot once one has opened, and nothing from an ended calendar", () => {
    expect(plan([], [calendar({}, 1)], 9_900n)).toEqual([]);
    expect(plan([], [calendar({}, 1)], 10_900n)).toEqual([
      { kind: "openScheduled", scheduleId: 4, slot: 1 },
    ]);
    expect(plan([], [calendar({ ended: true })], 9_900n)).toEqual([]);
  });

  it("opens auctions after sales and before clearing", () => {
    const loan = market(auction({ id: 1, status: "Cleared", matched: 5n }));
    loan.sales.set(0, { id: 0, needsRestart: false });
    const due = market(auction({ id: 2, revealEnd: 0n }));
    expect(plan([due, loan], [calendar()], 9_900n).map((job) => job.kind)).toEqual([
      "writeOff",
      "openScheduled",
      "clear",
      "record",
    ]);
  });
});
