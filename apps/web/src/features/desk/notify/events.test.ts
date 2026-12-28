import { describe, expect, it } from "vitest";
import { noticesFor, type Snapshot, type WatchOrder } from "./events";

const HOUR = 3600;
const COMMIT_END = 1_000_000;
const REVEAL_END = COMMIT_END + 4 * HOUR;

function order(over: Partial<WatchOrder> = {}): WatchOrder {
  return {
    auctionId: 23,
    commitment: "aa",
    status: "Committed",
    fill: null,
    amount: "1000000000",
    bondForfeited: null,
    automatic: true,
    ...over,
  };
}

function snap(at: number, over: Partial<Snapshot> = {}): Snapshot {
  return {
    at,
    orders: [order()],
    auctions: {
      23: { id: 23, status: "Open", commitEnd: COMMIT_END, revealEnd: REVEAL_END, rateTick: null },
    },
    loans: [],
    claims: [],
    sales: [],
    ...over,
  };
}

const keys = (prev: Snapshot | null, next: Snapshot) => noticesFor(prev, next).map((n) => n.key);

describe("noticesFor", () => {
  it("raises nothing on the first reading, so old events never replay", () => {
    expect(
      noticesFor(null, snap(REVEAL_END + 10, { orders: [order({ status: "Settled" })] }))
    ).toEqual([]);
  });

  it("tells an automatic order's owner when its rate is revealed", () => {
    const notices = noticesFor(
      snap(COMMIT_END + 60),
      snap(COMMIT_END + 120, { orders: [order({ status: "Revealed" })] })
    );
    expect(notices).toEqual([
      {
        key: "revealed:23:aa",
        title: "Rate revealed · auction 23",
        body: "Your sealed rate is now open. The auction clears when reveals close.",
        href: "/desk/history/23",
      },
    ]);
  });

  it("reminds a manual order's owner when reveals open and when one hour is left", () => {
    const manual = { orders: [order({ automatic: false })] };
    expect(keys(snap(COMMIT_END - 30, manual), snap(COMMIT_END + 30, manual))).toEqual([
      "reveal-open:23:aa",
    ]);
    expect(
      keys(snap(REVEAL_END - HOUR - 30, manual), snap(REVEAL_END - HOUR + 30, manual))
    ).toEqual(["reveal-hour:23:aa"]);
  });

  it("does not remind about a reveal window that has already closed", () => {
    const manual = { orders: [order({ automatic: false })] };
    expect(keys(snap(COMMIT_END - 30, manual), snap(REVEAL_END + 30, manual))).toEqual([]);
  });

  it("does not remind an automatic order's owner to reveal", () => {
    expect(keys(snap(COMMIT_END - 30), snap(COMMIT_END + 30))).toEqual([]);
  });

  it("says whether a settled order was matched in full, in part or not at all", () => {
    const cleared = {
      auctions: {
        23: {
          id: 23,
          status: "Cleared" as const,
          commitEnd: COMMIT_END,
          revealEnd: REVEAL_END,
          rateTick: 500,
        },
      },
    };
    const body = (fill: string) =>
      noticesFor(
        snap(REVEAL_END - 10, { orders: [order({ status: "Revealed" })] }),
        snap(REVEAL_END + 10, { ...cleared, orders: [order({ status: "Settled", fill })] })
      )[0]?.body;
    expect(body("1000000000")).toBe(
      "The auction cleared at 5.00%. Your order was matched in full."
    );
    expect(body("400000000")).toBe(
      "The auction cleared at 5.00%. Your order was matched in part; the rest came back to you."
    );
    expect(body("0")).toBe(
      "The auction cleared at 5.00%. Your order was not matched; everything came back to you, bond included."
    );
  });

  it("explains a refund after a failed auction, and a bond kept for an order never revealed", () => {
    const failed = {
      auctions: {
        23: {
          id: 23,
          status: "Failed" as const,
          commitEnd: COMMIT_END,
          revealEnd: REVEAL_END,
          rateTick: null,
        },
      },
    };
    expect(
      noticesFor(
        snap(REVEAL_END - 10),
        snap(REVEAL_END + 10, { ...failed, orders: [order({ status: "Refunded" })] })
      )[0]
    ).toMatchObject({
      title: "Auction 23 did not clear",
      body: "Everything you put in came back to you, bond included.",
    });
    expect(
      noticesFor(
        snap(REVEAL_END - 10),
        snap(REVEAL_END + 10, { orders: [order({ status: "Refunded", bondForfeited: "5000000" })] })
      )[0]
    ).toMatchObject({
      title: "Bond kept · auction 23",
      body: "Your order was not revealed before reveals closed, so its bond was kept. The rest came back to you.",
    });
  });

  it("explains an order set aside because its collateral was short at its rate", () => {
    expect(
      noticesFor(
        snap(COMMIT_END + 10),
        snap(COMMIT_END + 70, { orders: [order({ status: "Voided" })] })
      )[0]
    ).toMatchObject({
      title: "Order set aside · auction 23",
      body: "At your revealed rate the collateral was below what the loan needs, so the order left the auction. Nothing is lost; it comes back to you, bond included.",
    });
  });

  it("warns 24 hours and 1 hour before a loan's repayment window closes", () => {
    const loans = { orders: [], loans: [{ seriesId: 23, windowEnd: 5_000_000 }] };
    expect(keys(snap(5_000_000 - 86_400 - 5, loans), snap(5_000_000 - 86_400 + 5, loans))).toEqual([
      "repay-day:23",
    ]);
    expect(keys(snap(5_000_000 - HOUR - 5, loans), snap(5_000_000 - HOUR + 5, loans))).toEqual([
      "repay-hour:23",
    ]);
    expect(keys(snap(5_000_000 - 86_400 - 5, loans), snap(5_000_000 + 5, loans))).toEqual([]);
  });

  it("tells a lender when claims can be redeemed, even after a gap", () => {
    const claims = { orders: [], claims: [{ seriesId: 23, windowEnd: 5_000_000 }] };
    expect(keys(snap(4_000_000, claims), snap(5_000_100, claims))).toEqual(["redeem:23"]);
  });

  it("tells a borrower when a sale starts on their collateral, once", () => {
    const before = snap(100, { orders: [] });
    const after = snap(160, { orders: [], sales: [{ seriesId: 14, saleId: 0 }] });
    expect(noticesFor(before, after)).toEqual([
      {
        key: "sale:14:0",
        title: "Collateral on sale · loan 14",
        body: "Your loan fell below its margin or was not repaid in time, so part of its collateral is being sold to repay the lenders.",
        href: "/desk/sales/14/0",
      },
    ]);
    expect(
      noticesFor(after, snap(220, { orders: [], sales: [{ seriesId: 14, saleId: 0 }] }))
    ).toEqual([]);
  });

  it("never puts an amount or an address in a notice", () => {
    const all = noticesFor(
      snap(COMMIT_END - 30, { orders: [order({ automatic: false })] }),
      snap(COMMIT_END + 30, {
        orders: [order({ automatic: false })],
        sales: [{ seriesId: 1, saleId: 2 }],
      })
    );
    for (const notice of all)
      expect(`${notice.title} ${notice.body}`).not.toMatch(/USDC|G[A-Z2-7]{55}|\d{4,}/);
  });
});
