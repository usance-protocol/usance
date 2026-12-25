import { readFileSync } from "node:fs";

import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { commitment, openSeal, roundOpensAt, sealRate, type Beacon } from "@usance/sdk";
import { describe, expect, it } from "vitest";

import type {
  AuctionView,
  OrderRef,
  OrderView,
  SaleView,
  SeriesView,
} from "../src/domain/market.js";
import { key, type Job } from "../src/domain/plan.js";
import { Keeper, type Duties, type Limits } from "../src/keeper.js";
import type { SealOpener, VaultHistory } from "../src/ports/vault.js";
import type { CalendarView } from "../src/domain/calendar.js";
import type { Holdings, Roles } from "../src/domain/rent.js";
import type { ChainReader, Committed, CommittedPage, Ledger } from "../src/ports/chain.js";
import type { Rent, RentReport } from "../src/ports/rent.js";
import type { Outcome, Submitter } from "../src/ports/submitter.js";

const numbers = new Map<string, number>();

function commitmentOf(id: number): string {
  return id.toString(16).padStart(64, "0");
}

function numberOf(commitment: string): number {
  const id = numbers.get(commitment);
  if (id === undefined) {
    throw new Error(`no test order has commitment ${commitment}`);
  }
  return id;
}

function label(job: Job): string {
  switch (job.kind) {
    case "settle":
    case "refund":
    case "reveal":
      return `${job.kind}:${job.auctionId}:${numberOf(job.order.commitment)}`;
    case "collect":
      return `${job.kind}:${job.auctionId}:${numberOf(job.commitment)}`;
    default:
      return key(job);
  }
}

type TestOrder = Omit<OrderView, "commitment"> & { id: number; commitment?: string };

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

  events: Committed[] = [];
  historyFrom = 0n;
  coveredUntil: bigint | null = null;

  async committed(cursor: string | null): Promise<CommittedPage> {
    const from = cursor === null ? 0 : Number(cursor);
    return {
      orders: this.events.slice(from),
      cursor: String(this.events.length),
      coveredUntil: this.coveredUntil ?? this.ledger.closeTime,
      historyFrom: this.historyFrom,
    };
  }

  async order(auctionId: number, order: OrderRef): Promise<OrderView | null> {
    this.reads.push(`order:${auctionId}:${numberOf(order.commitment)}`);
    return this.orders.get(`${auctionId}:${order.owner}:${order.commitment}`) ?? null;
  }

  orderOf(job: { auctionId: number; order: OrderRef }): OrderView | undefined {
    return this.orders.get(`${job.auctionId}:${job.order.owner}:${job.order.commitment}`);
  }

  commitOnly(auctionId: number, id: number, owner: string): void {
    const commitment = commitmentOf(id);
    numbers.set(commitment, id);
    this.events.push({ auctionId, owner, commitment });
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

  setOrder(auctionId: number, order: TestOrder): void {
    const { id, ...view } = order;
    const commitment = order.commitment ?? commitmentOf(id);
    numbers.set(commitment, id);
    const name = `${auctionId}:${order.owner}:${commitment}`;
    if (!this.orders.has(name)) {
      this.events.push({ auctionId, owner: order.owner, commitment });
    }
    this.orders.set(name, { ...view, commitment });
  }

  sealedOrders = new Map<string, Uint8Array>();
  positions = new Map<string, string>();
  queuedOffers = new Set<string>();
  claims = new Map<string, bigint>();

  async sealed(auctionId: number, order: OrderRef): Promise<Uint8Array | null> {
    const id = numberOf(order.commitment);
    this.reads.push(`sealed:${auctionId}:${id}`);
    return this.sealedOrders.get(`${auctionId}:${id}`) ?? null;
  }

  async vaultPosition(auctionId: number, commitment: string): Promise<string | null> {
    return this.positions.get(`${auctionId}:${numberOf(commitment)}`) ?? null;
  }

  async vaultQueued(lender: string, scheduleId: number, slot: number): Promise<boolean> {
    return this.queuedOffers.has(`${lender}:${scheduleId}:${slot}`);
  }

  async vaultClaims(lender: string, seriesId: number): Promise<bigint> {
    return this.claims.get(`${lender}:${seriesId}`) ?? 0n;
  }
}

class Contracts implements Submitter {
  readonly tried: string[] = [];
  readonly #answers: (job: Job) => Outcome;

  constructor(answers: (job: Job) => Outcome) {
    this.#answers = answers;
  }

  async attempt(job: Job): Promise<Outcome> {
    this.tried.push(label(job));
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
    origin: null,
    commitStart: 0n,
    commitEnd: 500n,
    revealEnd: 1_000n,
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
    chain.auctions = [auction(0)];
    chain.setOrder(0, { id: 0, side: "Offer", status: "Revealed", owner: "GA" });
    chain.setOrder(0, { id: 1, side: "Offer", status: "Committed", owner: "GB" });
    chain.setOrder(0, { id: 2, side: "Offer", status: "Revealed", owner: "GC" });
    let paused = true;
    const contracts = new Contracts((job) => {
      if (job.kind !== "settle" && job.kind !== "refund") {
        return landed;
      }
      if (numberOf(job.order.commitment) === 2 && paused) {
        return { kind: "refused", reason: "Paused" };
      }
      const order = chain.orderOf(job);
      if (order !== undefined) {
        chain.setOrder(job.auctionId, {
          ...order,
          id: numberOf(order.commitment),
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
    chain.auctions = [auction(0)];
    chain.setOrder(0, { id: 0, side: "Offer", status: "Revealed", owner: "GA" });
    chain.commitOnly(0, 1, "GB");
    chain.setOrder(0, { id: 2, side: "Offer", status: "Committed", owner: "GC" });
    const contracts = new Contracts((job) => {
      if (job.kind === "settle" || job.kind === "refund") {
        const order = chain.orderOf(job);
        if (order !== undefined) {
          chain.setOrder(job.auctionId, {
            ...order,
            id: numberOf(order.commitment),
            status: job.kind === "settle" ? "Settled" : "Refunded",
          });
        }
      }
      return landed;
    });
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    expect(contracts.tried).toEqual(["settle:0:0", "refund:0:2"]);
    expect(chain.reads).toContain("order:0:1");
    expect((await keeper.cycle()).tracked).toBe(0);
  });

  it("keeps an auction until the commit scan has covered its whole commit window", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { status: "Failed" })];
    chain.coveredUntil = 499n;
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock);
    expect((await keeper.cycle()).tracked).toBe(1);
    chain.coveredUntil = 500n;
    expect((await keeper.cycle()).tracked).toBe(0);
  });

  it("reports an auction whose commits began before the RPC's history and never forgets it", async () => {
    const chain = new Chain();
    chain.historyFrom = 100n;
    chain.auctions = [auction(0, { commitStart: 50n })];
    const keeper = new Keeper(chain, new Contracts(() => landed), limits, clock);
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const report = await keeper.cycle();
      expect(report.tracked).toBe(1);
      expect(report.problems).toContain(
        "auction 0: its commit window began before the RPC's oldest ledger, so orders committed then cannot be found"
      );
    }
  });

  it("stops asking to record once the rate feed says the auction is recorded", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 0n,
    });
    const contracts = new Contracts(() => ({ kind: "refused", reason: "AlreadyRecorded" }));
    const keeper = new Keeper(chain, contracts, limits, clock);
    await keeper.cycle();
    await keeper.cycle();
    expect(contracts.tried).toEqual(["record:0"]);
  });

  it("keeps asking to record after a refusal that can change", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0, { matched: 5n })];
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 0n,
    });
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
    chain.auctions = [auction(0, { matched: 5n })];
    chain.setOrder(0, { id: 0, side: "Bid", status: "Settled", owner: "GBORROWER" });
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 0n,
    });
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
    chain.auctions = [auction(0, { matched: 5n })];
    chain.setOrder(0, { id: 0, side: "Bid", status: "Settled", owner: "GBORROWER" });
    chain.setOrder(0, { id: 1, side: "Bid", status: "Revealed", owner: "GBORROWER" });
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 0n,
    });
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
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 1,
      openSales: 1,
      windowEnd: 0n,
    });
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
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 1,
      openSales: 0,
      windowEnd: 0n,
    });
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
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 0n,
    });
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
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 1,
      openSales: 1,
      windowEnd: 0n,
    });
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

describe("Keeper duties for sealed rates and the lend vault", () => {
  const beacon = JSON.parse(
    readFileSync(
      new URL("../../../packages/sdk/test/fixtures/quicknet-round-1000000.json", import.meta.url),
      "utf8"
    )
  ) as Beacon;
  const ROUND = 1_000_000;
  const COMMIT_END = BigInt(roundOpensAt(ROUND));
  const AUCTION = StrKey.encodeContract(Buffer.alloc(32, 7));
  const VAULT = StrKey.encodeContract(Buffer.alloc(32, 9));
  const PASSPHRASE = "Test SDF Network ; September 2015";
  const salt = Uint8Array.from({ length: 32 }, (_, index) => index);

  class StoredSeals implements SealOpener {
    opened = 0;
    failing = false;
    async open(sealed: Uint8Array) {
      this.opened += 1;
      if (this.failing) throw new Error("fewer than 2 drand relays agreed");
      return openSeal(sealed, { get: async () => beacon });
    }
  }

  class History implements VaultHistory {
    lenders: string[] = [];
    holding: string[] = [];
    down = false;
    async queued() {
      if (this.down) throw new Error("/v1/vault/queued answered 503");
      return this.lenders;
    }
    async holders() {
      if (this.down) throw new Error("/v1/vault/claims answered 503");
      return this.holding;
    }
  }

  function seal(owner: string, rateTick: number, origin: { auctionId: number }): string {
    return Buffer.from(
      commitment({
        networkPassphrase: PASSPHRASE,
        auction: AUCTION,
        key: origin,
        owner,
        side: "Offer",
        rateTick,
        salt,
      })
    ).toString("hex");
  }

  function duties(seals: SealOpener, history: History): Duties {
    return {
      passphrase: PASSPHRASE,
      auction: AUCTION,
      seals,
      vault: { address: VAULT, asset: "CUSD", history },
    };
  }

  it("reveals a sealed rate only once its round has opened, with a verified beacon, and only if it recomputes the commitment", async () => {
    const chain = new Chain();
    chain.ledger = { sequence: 100, closeTime: COMMIT_END + 60n };
    chain.auctions = [
      auction(0, {
        status: "Open",
        commitStart: COMMIT_END - 72_000n,
        commitEnd: COMMIT_END,
        revealEnd: COMMIT_END + 14_400n,
      }),
    ];
    const honest = Keypair.random().publicKey();
    const mismatched = Keypair.random().publicKey();
    const early = Keypair.random().publicKey();
    chain.setOrder(0, {
      id: 0,
      side: "Offer",
      status: "Committed",
      owner: honest,
      commitment: seal(honest, 412, { auctionId: 0 }),
    });
    const mismatchedCommitment = seal(mismatched, 413, { auctionId: 0 });
    chain.setOrder(0, {
      id: 1,
      side: "Offer",
      status: "Committed",
      owner: mismatched,
      commitment: mismatchedCommitment,
    });
    chain.setOrder(0, { id: 2, side: "Offer", status: "Committed", owner: "GPLAIN" });
    chain.setOrder(0, {
      id: 3,
      side: "Offer",
      status: "Committed",
      owner: early,
      commitment: seal(early, 412, { auctionId: 0 }),
    });
    chain.sealedOrders.set("0:0", await sealRate({ rateTick: 412, salt, commitEnd: COMMIT_END }));
    chain.sealedOrders.set("0:1", await sealRate({ rateTick: 412, salt, commitEnd: COMMIT_END }));
    chain.sealedOrders.set(
      "0:3",
      await sealRate({ rateTick: 412, salt, commitEnd: COMMIT_END + 3_000n })
    );
    const seals = new StoredSeals();
    const contracts = new Contracts(() => landed);
    const keeper = new Keeper(chain, contracts, limits, clock, null, duties(seals, new History()));

    seals.failing = true;
    let report = await keeper.cycle();
    expect(contracts.tried).toEqual([]);
    expect(report.problems.some((problem) => problem.includes("could not be opened yet"))).toBe(
      true
    );

    seals.failing = false;
    report = await keeper.cycle();
    expect(contracts.tried).toEqual([`reveal:0:0`]);
    expect(report.problems).toContain(
      `order 0:${mismatched}:${mismatchedCommitment}: its sealed rate does not match its commitment`
    );
    const opened = seals.opened;
    await keeper.cycle();
    expect(seals.opened).toBe(opened);
    expect(
      contracts.tried.filter(
        (job) => job === "reveal:0:1" || job === "reveal:0:2" || job === "reveal:0:3"
      )
    ).toEqual([]);
  });

  it("commits a queued offer only for a lender the chain confirms, in the commit window, for the vault's asset", async () => {
    const chain = new Chain();
    const history = new History();
    history.lenders = ["GL1", "GL2", "GL3"];
    chain.queuedOffers = new Set(["GL1:0:3", "GL3:0:3"]);
    chain.auctions = [
      auction(0, {
        status: "Open",
        origin: { scheduleId: 0, slot: 3 },
        commitStart: 4_000n,
        commitEnd: 6_000n,
        revealEnd: 7_000n,
      }),
      auction(1, {
        status: "Open",
        origin: { scheduleId: 1, slot: 0 },
        purchase: "COTHER",
        commitStart: 4_000n,
        commitEnd: 6_000n,
        revealEnd: 7_000n,
      }),
    ];
    const contracts = new Contracts(() => landed);
    const keeper = new Keeper(
      chain,
      contracts,
      limits,
      clock,
      null,
      duties(new StoredSeals(), history)
    );

    chain.ledger = { sequence: 100, closeTime: 3_000n };
    await keeper.cycle();
    expect(contracts.tried).toEqual([]);

    chain.ledger = { sequence: 101, closeTime: 5_000n };
    await keeper.cycle();
    expect(contracts.tried).toEqual(["commitQueued:0:3:GL1", "commitQueued:0:3:GL3"]);

    history.down = true;
    const report = await keeper.cycle();
    expect(contracts.tried).toHaveLength(2);
    expect(
      report.problems.some((problem) => problem.includes("vault history could not be read"))
    ).toBe(true);
  });

  it("collects vault orders instead of settling them and keeps the auction until every position is booked", async () => {
    const chain = new Chain();
    chain.auctions = [auction(0)];
    chain.setOrder(0, { id: 0, side: "Offer", status: "Revealed", owner: VAULT });
    chain.setOrder(0, { id: 1, side: "Offer", status: "Revealed", owner: "GDIRECT" });
    chain.positions.set("0:0", "GLENDER");
    const contracts = new Contracts((job) => {
      if (job.kind === "collect") {
        chain.positions.delete(`${job.auctionId}:${numberOf(job.commitment)}`);
        chain.setOrder(0, { id: 0, side: "Offer", status: "Settled", owner: VAULT });
      }
      if (job.kind === "settle") {
        chain.setOrder(0, { id: 1, side: "Offer", status: "Settled", owner: "GDIRECT" });
      }
      return landed;
    });
    const keeper = new Keeper(
      chain,
      contracts,
      limits,
      clock,
      null,
      duties(new StoredSeals(), new History())
    );
    await keeper.cycle();
    expect(contracts.tried).toEqual(["collect:0:0", "settle:0:1"]);
    expect((await keeper.cycle()).tracked).toBe(0);
  });

  it("redeems a matured series only for lenders whose claims the chain confirms", async () => {
    const chain = new Chain();
    const history = new History();
    history.holding = ["GL1", "GL2"];
    chain.claims.set("GL1:0", 5n);
    chain.auctions = [auction(0, { matched: 10n })];
    chain.allSeries.set(0, {
      id: 0,
      claimToken: "CCLAIM",
      nextSaleId: 0,
      openSales: 0,
      windowEnd: 8_000n,
    });
    const contracts = new Contracts(() => landed);
    const keeper = new Keeper(
      chain,
      contracts,
      limits,
      clock,
      null,
      duties(new StoredSeals(), history)
    );
    chain.ledger = { sequence: 100, closeTime: 7_000n };
    await keeper.cycle();
    expect(contracts.tried.filter((job) => job.startsWith("redeemMatured"))).toEqual([]);
    chain.ledger = { sequence: 101, closeTime: 8_000n };
    await keeper.cycle();
    expect(contracts.tried.filter((job) => job.startsWith("redeemMatured"))).toEqual([
      "redeemMatured:0:GL1",
    ]);
  });
});
