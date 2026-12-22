import { describe, expect, it } from "vitest";

import type { AuctionView, OrderView, SaleView, SeriesView } from "../src/domain/market.js";
import { key, type Job } from "../src/domain/plan.js";
import { Keeper, type Limits } from "../src/keeper.js";
import type { CalendarView } from "../src/domain/calendar.js";
import type { Holdings, Roles } from "../src/domain/rent.js";
import type { ChainReader, Ledger } from "../src/ports/chain.js";
import type { Rent, RentReport } from "../src/ports/rent.js";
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

  calendars: CalendarView[] = [];

  async calendar(id: number): Promise<CalendarView | null> {
    return this.calendars[id] ?? null;
  }

  async auction(id: number): Promise<AuctionView | null> {
    this.reads.push(`auction:${id}`);
    return this.auctions[id] ?? null;
  }

  async order(auctionId: number, orderId: number): Promise<OrderView | null> {
    this.reads.push(`order:${auctionId}:${orderId}`);
    return this.orders.get(`${auctionId}:${orderId}`) ?? null;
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

  supplies = new Map<string, bigint>();
  roleList: Roles[] = [];

  async roles(contract: string): Promise<Roles[]> {
    return this.roleList.filter((entry) => entry.owner === contract);
  }

  async claimSupply(token: string): Promise<bigint> {
    return this.supplies.get(token) ?? 0n;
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
  return {
    id,
    status: "Cleared",
    revealEnd: 1_000n,
    nextOrderId: 0,
    matched: 0n,
    purchase: "CUSD",
    collateral: "CCOL",
    termDays: 7,
    ...changes,
  };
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

  it("treats a withdrawn order as gone and still settles, refunds and forgets the auction", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { nextOrderId: 3 })];
    chain.setOrder(0, { id: 0, side: "Offer", status: "Revealed", owner: "GA" });
    chain.setOrder(0, { id: 2, side: "Offer", status: "Committed", owner: "GC" });
    const contracts = new Contracts((job) => {
      if (job.kind === "settle" || job.kind === "refund") {
        const order = chain.orders.get(`${job.auctionId}:${job.orderId}`);
        if (order !== undefined) {
          chain.setOrder(job.auctionId, {
            ...order,
            status: job.kind === "settle" ? "Settled" : "Refunded",
          });
        }
      }
      return landed;
    });
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    expect(contracts.tried).toEqual(["settle:0:0", "refund:0:2"]);
    expect((await keeper.cycle()).tracked).toBe(0);
  });

  it("stops asking to record once the rate feed says the auction is recorded", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 0, openSales: 0 });
    const contracts = new Contracts(() => ({ kind: "refused", reason: "AlreadyRecorded" }));
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    await keeper.cycle();
    expect(contracts.tried).toEqual(["record:0"]);
  });

  it("keeps asking to record after a refusal that can change", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 0, openSales: 0 });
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
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 0, openSales: 0 });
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
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 0, openSales: 0 });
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
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 1, openSales: 1 });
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
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 1, openSales: 0 });
    chain.reads = [];
    expect((await keeper.cycle()).tracked).toBe(0);
    expect(chain.reads).toContain("sale:0:0");
  });
});

class Landlord implements Rent {
  readonly passes: Holdings[] = [];
  report: RentReport = { extended: 0, paid: 0n, dailyCost: 0n, problems: [] };

  async pass(holdings: Holdings): Promise<RentReport> {
    this.passes.push(holdings);
    return this.report;
  }
}

const watched = {
  auction: "CAUCTION",
  locker: "CLOCKER",
  rateFeed: "CFEED",
  oracleGuard: "CGUARD",
  timelock: "CTIMELOCK",
};

describe("Keeper rent", () => {
  it("pays rent on the first cycle and then once every interval", async () => {
    const chain = new Chain();
    const landlord = new Landlord();
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock, {
      rent: landlord,
      everyLedgers: 720,
      contracts: watched,
    });
    await keeper.cycle();
    chain.ledger = { sequence: 100 + 719, closeTime: 9_000n };
    await keeper.cycle();
    expect(landlord.passes).toHaveLength(1);
    chain.ledger = { sequence: 100 + 720, closeTime: 9_005n };
    expect((await keeper.cycle()).rent).not.toBeNull();
    expect(landlord.passes).toHaveLength(2);
  });

  it("keeps a finished series alive while claims are outstanding, with every token, term and role", async () => {
    const chain = new Chain();
    chain.auctions = [
      auction(0, { matched: 5n, purchase: "CUSD", collateral: "CCOL", termDays: 7 }),
      auction(1, { status: "Failed", purchase: "CUSD", collateral: "CGOLD", termDays: 28 }),
    ];
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 0, openSales: 0 });
    chain.supplies.set("CCLAIM", 10n);
    chain.roleList = [
      { owner: "CAUCTION", role: "guardian", accounts: ["CGUARDIAN"] },
      { owner: "CTIMELOCK", role: "proposer", accounts: ["CADMIN", "CBACKUP"] },
    ];
    const landlord = new Landlord();
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock, {
      rent: landlord,
      everyLedgers: 1,
      contracts: watched,
    });
    expect((await keeper.cycle()).tracked).toBe(0);

    const held = landlord.passes[0];
    expect(held?.purchaseTokens).toEqual(["CUSD"]);
    expect(held?.collateralTokens).toEqual(["CCOL", "CGOLD"]);
    expect(held?.terms).toEqual([7, 28]);
    expect(held?.auctions).toEqual([]);
    expect(held?.series).toEqual([{ id: 0, claimToken: "CCLAIM" }]);
    expect(held?.roles.map((entry) => `${entry.owner} ${entry.role}`)).toEqual([
      "CAUCTION guardian",
      "CTIMELOCK proposer",
    ]);

    chain.supplies.set("CCLAIM", 0n);
    chain.ledger = { sequence: 101, closeTime: 5_005n };
    await keeper.cycle();
    expect(landlord.passes[1]?.series).toEqual([]);
  });

  it("lists the records of a live auction, its open sale and its recorded rate", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, { id: 0, claimToken: "CCLAIM", nextSaleId: 1, openSales: 1 });
    chain.sales.set("0:0", { id: 0, needsRestart: false });
    const landlord = new Landlord();
    const keeper = new Keeper(
      chain,
      new Contracts((job) =>
        job.kind === "writeOff" ? { kind: "refused", reason: "CollateralLeft" } : landed
      ),
      limits,
      clock,
      { rent: landlord, everyLedgers: 1, contracts: watched }
    );
    await keeper.cycle();
    const held = landlord.passes[0];
    expect(held?.auctions).toEqual([{ id: 0, cleared: true }]);
    expect(held?.sales).toEqual([{ series: 0, sale: 0 }]);
    expect(held?.recorded).toEqual([0]);
  });

  it("warns when the operator cannot pay 30 more days of rent, and passes on rent problems", async () => {
    const chain = new Chain();
    chain.funds = 2_000_000_000n;
    const landlord = new Landlord();
    landlord.report = { extended: 3, paid: 5n, dailyCost: 70_000_000n, problems: ["too dear"] };
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock, {
      rent: landlord,
      everyLedgers: 1,
      contracts: watched,
    });
    expect((await keeper.cycle()).problems).toEqual([
      "too dear",
      "operator balance 2000000000 stroops covers fewer than 30 days of rent (2100000000)",
    ]);
  });
});

describe("Keeper calendars", () => {
  const view: CalendarView = {
    id: 0,
    purchase: "CUSD",
    collateral: "CCOL",
    termDays: 7,
    firstCommitStart: 5_000n,
    every: 1_000n,
    openAhead: 100n,
    slots: 3,
    ended: false,
  };

  it("opens each slot once, moves on when the chain says it is opened, and reports a refused price", async () => {
    const chain = new Chain();
    chain.ledger = { sequence: 100, closeTime: 4_900n };
    chain.calendars = [view];
    let answer: Outcome = landed;
    const contracts = new Contracts(() => answer);
    const keeper = new Keeper(chain, contracts, limits, clock);

    await keeper.cycle();
    await keeper.cycle();
    expect(contracts.tried).toEqual(["openScheduled:0:0"]);

    chain.ledger = { sequence: 300, closeTime: 5_900n };
    answer = { kind: "refused", reason: "OracleFailed" };
    expect((await keeper.cycle()).problems).toEqual([
      "calendar 0: its next auction was refused (OracleFailed)",
    ]);
    answer = { kind: "refused", reason: "HostError: Error(Budget, ExceededLimit)" };
    expect((await keeper.cycle()).problems).toEqual([
      "calendar 0: its next auction was refused (HostError: Error(Budget, ExceededLimit))",
    ]);
    answer = { kind: "refused", reason: "SlotOpened" };
    expect((await keeper.cycle()).problems).toEqual([]);
    await keeper.cycle();
    expect(contracts.tried).toEqual([
      "openScheduled:0:0",
      "openScheduled:0:1",
      "openScheduled:0:1",
      "openScheduled:0:1",
    ]);
  });

  it("forgets an ended or finished calendar and tells rent about live ones", async () => {
    const chain = new Chain();
    chain.ledger = { sequence: 100, closeTime: 4_000n };
    chain.calendars = [view, { ...view, id: 1, ended: true }];
    const landlord = new Landlord();
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock, {
      rent: landlord,
      everyLedgers: 1,
      contracts: watched,
    });
    await keeper.cycle();
    expect(landlord.passes[0]?.calendars).toEqual([{ id: 0, openedBefore: 0 }]);
    expect(landlord.passes[0]?.markets).toEqual([
      { purchase: "CUSD", collateral: "CCOL", termDays: 7 },
    ]);

    chain.ledger = { sequence: 101, closeTime: 7_000n };
    await keeper.cycle();
    expect(landlord.passes[1]?.calendars).toEqual([]);
  });
});
