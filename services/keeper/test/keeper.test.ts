import { describe, expect, it } from "vitest";

import type { AuctionView, OrderView, SaleView, SeriesView } from "../src/domain/market.js";
import { key, type Job } from "../src/domain/plan.js";
import { Keeper, type Limits } from "../src/keeper.js";
import type { ChainReader, Ledger } from "../src/ports/chain.js";
import type { Outcome, Submitter } from "../src/ports/submitter.js";

class Chain implements ChainReader {
  ledger: Ledger = { sequence: 100, closeTime: 5_000n };
  auctions: AuctionView[] = [];
  orders = new Map<string, OrderView>();
  allSeries = new Map<number, SeriesView>();
  obligations = new Set<string>();
  sales = new Map<string, SaleView>();
  funds = 1_000_000_000n;
  reads: string[] = [];

  async latest(): Promise<Ledger> {
    return this.ledger;
  }

  async auction(id: number): Promise<AuctionView | null> {
    this.reads.push(`auction:${id}`);
    return this.auctions[id] ?? null;
  }

  async order(auctionId: number, orderId: number): Promise<OrderView> {
    this.reads.push(`order:${auctionId}:${orderId}`);
    const order = this.orders.get(`${auctionId}:${orderId}`);
    if (order === undefined) {
      throw new Error("no such order");
    }
    return order;
  }

  async series(id: number): Promise<SeriesView | null> {
    return this.allSeries.get(id) ?? null;
  }

  async hasObligation(seriesId: number, borrower: string): Promise<boolean> {
    this.reads.push(`obligation:${seriesId}:${borrower}`);
    return this.obligations.has(`${seriesId}:${borrower}`);
  }

  async sale(seriesId: number, saleId: number): Promise<SaleView | null> {
    this.reads.push(`sale:${seriesId}:${saleId}`);
    return this.sales.get(`${seriesId}:${saleId}`) ?? null;
  }

  async balance(): Promise<bigint> {
    return this.funds;
  }

  setOrder(auctionId: number, order: OrderView): void {
    this.orders.set(`${auctionId}:${order.id}`, order);
  }
}

class Contracts implements Submitter {
  readonly tried: string[] = [];
  readonly #answers: (job: Job) => Outcome;

  constructor(answers: (job: Job) => Outcome) {
    this.#answers = answers;
  }

  async attempt(job: Job): Promise<Outcome> {
    this.tried.push(key(job));
    return this.#answers(job);
  }
}

const limits: Limits = { cycleMs: 60_000, maxDueLedgers: 10, minBalance: 100_000_000n };
const landed: Outcome = { kind: "landed", hash: "h", ledger: 1 };
const clock = () => 0;

function auction(id: number, changes: Partial<AuctionView> = {}): AuctionView {
  return { id, status: "Cleared", revealEnd: 1_000n, nextOrderId: 0, matched: 0n, ...changes };
}

describe("Keeper", () => {
  it("settles and refunds, stops reading final orders, and forgets a finished auction", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { nextOrderId: 3 })];
    chain.setOrder(0, { id: 0, side: "Offer", status: "Revealed", owner: "GA" });
    chain.setOrder(0, { id: 1, side: "Offer", status: "Committed", owner: "GB" });
    chain.setOrder(0, { id: 2, side: "Offer", status: "Revealed", owner: "GC" });
    let paused = true;
    const contracts = new Contracts((job) => {
      if (job.kind !== "settle" && job.kind !== "refund") {
        return landed;
      }
      if (job.orderId === 2 && paused) {
        return { kind: "refused", reason: "Paused" };
      }
      const order = chain.orders.get(`${job.auctionId}:${job.orderId}`);
      if (order !== undefined) {
        chain.setOrder(job.auctionId, {
          ...order,
          status: job.kind === "settle" ? "Settled" : "Refunded",
        });
      }
      return landed;
    });
    const keeper = new Keeper(chain, contracts, limits, clock);
    const orderReads = () => chain.reads.filter((read) => read.startsWith("order"));

    await keeper.cycle();
    expect(contracts.tried).toEqual(["settle:0:0", "settle:0:2", "refund:0:1"]);

    chain.reads = [];
    expect((await keeper.cycle()).tracked).toBe(1);
    expect(orderReads()).toEqual(["order:0:0", "order:0:1", "order:0:2"]);

    chain.reads = [];
    paused = false;
    expect((await keeper.cycle()).tracked).toBe(1);
    expect(orderReads()).toEqual(["order:0:2"]);

    chain.reads = [];
    expect((await keeper.cycle()).tracked).toBe(0);
    expect(orderReads()).toEqual(["order:0:2"]);

    chain.reads = [];
    await keeper.cycle();
    expect(chain.reads).toEqual(["auction:1"]);
  });

  it("stops asking to record once the rate feed says the auction is recorded", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, nextSaleId: 0, openSales: 0 });
    const contracts = new Contracts(() => ({ kind: "refused", reason: "AlreadyRecorded" }));
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    await keeper.cycle();
    expect(contracts.tried).toEqual(["record:0"]);
  });

  it("keeps asking to record after a refusal that can change", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, nextSaleId: 0, openSales: 0 });
    const contracts = new Contracts(() => ({ kind: "refused", reason: "Paused" }));
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    await keeper.cycle();
    expect(contracts.tried).toEqual(["record:0", "record:0"]);
  });

  it("raises a problem when clearing stays due, and drops it once it lands", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { status: "Open" })];
    let outcome: Outcome = { kind: "expired", hash: "h" };
    const keeper = new Keeper(chain, new Contracts(() => outcome), limits, clock);
    expect((await keeper.cycle()).problems).toEqual([]);
    chain.ledger = { sequence: 110, closeTime: 5_050n };
    expect((await keeper.cycle()).problems).toEqual([]);
    chain.ledger = { sequence: 111, closeTime: 5_055n };
    expect((await keeper.cycle()).problems).toEqual(["clear:0 has been due for 11 ledgers"]);
    outcome = landed;
    expect((await keeper.cycle()).problems).toEqual([]);
  });

  it("sends nothing more once the cycle's time is spent", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { status: "Open" }), auction(1, { status: "Open" })];
    let now = 0;
    const contracts = new Contracts(() => {
      now += limits.cycleMs;
      return landed;
    });
    const keeper = new Keeper(chain, contracts, limits, () => now);
    const report = await keeper.cycle();
    expect(contracts.tried).toEqual(["clear:0"]);
    expect(report.attempts).toHaveLength(1);
  });

  it("checks every open loan each cycle and reports a refused price", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n, nextOrderId: 1 })];
    chain.setOrder(0, { id: 0, side: "Bid", status: "Settled", owner: "GBORROWER" });
    chain.allSeries.set(0, { id: 0, nextSaleId: 0, openSales: 0 });
    chain.obligations.add("0:GBORROWER");
    let reason = "OracleFailed";
    const contracts = new Contracts((job) =>
      job.kind === "record" ? landed : { kind: "refused", reason }
    );
    const keeper = new Keeper(chain, contracts, limits, clock);
    expect((await keeper.cycle()).problems).toEqual([
      "series 0: the guard refused a price (OracleFailed)",
    ]);
    reason = "Healthy";
    expect((await keeper.cycle()).problems).toEqual([]);
    expect(contracts.tried.filter((name) => name.startsWith("startLiquidation"))).toEqual([
      "startLiquidation:0:GBORROWER",
      "startLiquidation:0:GBORROWER",
    ]);
  });

  it("watches a borrower again while another of their bids can still open a loan", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n, nextOrderId: 2 })];
    chain.setOrder(0, { id: 0, side: "Bid", status: "Settled", owner: "GBORROWER" });
    chain.setOrder(0, { id: 1, side: "Bid", status: "Revealed", owner: "GBORROWER" });
    chain.allSeries.set(0, { id: 0, nextSaleId: 0, openSales: 0 });
    const contracts = new Contracts((job) => {
      if (job.kind === "settle") {
        chain.setOrder(0, { id: 1, side: "Bid", status: "Settled", owner: "GBORROWER" });
        chain.obligations.add("0:GBORROWER");
      }
      return job.kind === "startLiquidation" ? { kind: "refused", reason: "Healthy" } : landed;
    });
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    const second = await keeper.cycle();
    expect(contracts.tried).toContain("startLiquidation:0:GBORROWER");
    expect(second.tracked).toBe(1);
  });

  it("follows each open sale until it closes and warns when the operator runs low", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, nextSaleId: 1, openSales: 1 });
    chain.sales.set("0:0", { id: 0, needsRestart: true });
    chain.funds = 1n;
    const contracts = new Contracts((job) => {
      if (job.kind === "writeOff") {
        return { kind: "refused", reason: "CollateralLeft" };
      }
      return landed;
    });
    const keeper = new Keeper(chain, contracts, limits, clock);
    const report = await keeper.cycle();
    expect(contracts.tried).toEqual(["restartLiquidation:0:0", "writeOff:0:0", "record:0"]);
    expect(report.problems).toEqual([`operator balance 1 stroops is below ${limits.minBalance}`]);

    chain.sales.delete("0:0");
    chain.allSeries.set(0, { id: 0, nextSaleId: 1, openSales: 0 });
    chain.reads = [];
    expect((await keeper.cycle()).tracked).toBe(0);
    expect(chain.reads).toContain("sale:0:0");
  });
});
