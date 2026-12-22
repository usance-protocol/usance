import {
  bidsFinal,
  borrowers,
  hasSeries,
  isDone,
  isFinal,
  tracked,
  type Tracked,
} from "./domain/market.js";
import { key, plan, type Job } from "./domain/plan.js";
import type { Holdings } from "./domain/rent.js";
import type { ChainReader, Ledger } from "./ports/chain.js";
import type { Rent, RentReport } from "./ports/rent.js";
import type { Outcome, Submitter } from "./ports/submitter.js";

export const RECORD_SETTLED = new Set(["AlreadyRecorded", "TooOld", "WrongMarket", "NotCleared"]);
const WATCHED = new Set<Job["kind"]>(["clear", "startLiquidation", "restartLiquidation"]);

export interface Limits {
  cycleMs: number;
  maxDueLedgers: number;
  minBalance: bigint;
}

export interface Watched {
  auction: string;
  locker: string;
  rateFeed: string;
  oracleGuard: string;
  timelock: string;
}

export interface RentSchedule {
  rent: Rent;
  everyLedgers: number;
  contracts: Watched;
}

const RENT_RESERVE_DAYS = 30n;

export interface Attempt {
  job: Job;
  outcome: Outcome;
}

export interface Report {
  ledger: Ledger;
  attempts: Attempt[];
  problems: string[];
  tracked: number;
  rent: RentReport | null;
}

export class Keeper {
  readonly #chain: ChainReader;
  readonly #submitter: Submitter;
  readonly #limits: Limits;
  readonly #now: () => number;
  readonly #market = new Map<number, Tracked>();
  readonly #dueSince = new Map<string, { kind: Job["kind"]; since: number }>();
  readonly #priceRefused = new Map<number, string>();
  readonly #rent: RentSchedule | null;
  readonly #purchaseTokens = new Set<string>();
  readonly #collateralTokens = new Set<string>();
  readonly #terms = new Set<number>();
  readonly #redeemable = new Map<number, string>();
  #nextAuction = 0;
  #lastRent: number | null = null;
  #rentProblems: string[] = [];
  #dailyRent = 0n;

  constructor(
    chain: ChainReader,
    submitter: Submitter,
    limits: Limits,
    now: () => number,
    rent: RentSchedule | null = null
  ) {
    this.#chain = chain;
    this.#submitter = submitter;
    this.#limits = limits;
    this.#now = now;
    this.#rent = rent;
  }

  async cycle(): Promise<Report> {
    const started = this.#now();
    const ledger = await this.#chain.latest();
    await this.#discover();
    for (const entry of this.#market.values()) {
      await this.#refresh(entry);
    }
    const attempts: Attempt[] = [];
    for (const job of plan(this.#market.values(), ledger.closeTime)) {
      if (this.#now() - started >= this.#limits.cycleMs) {
        break;
      }
      const outcome = await this.#submitter.attempt(job);
      this.#learn(job, outcome, ledger);
      attempts.push({ job, outcome });
    }
    for (const [id, entry] of this.#market) {
      if (isDone(entry)) {
        this.#market.delete(id);
        if (entry.series !== null) {
          this.#redeemable.set(id, entry.series.claimToken);
        }
      }
    }
    let rent: RentReport | null = null;
    const schedule = this.#rent;
    if (
      schedule !== null &&
      (this.#lastRent === null || ledger.sequence - this.#lastRent >= schedule.everyLedgers)
    ) {
      this.#lastRent = ledger.sequence;
      rent = await schedule.rent.pass(await this.#holdings(schedule.contracts));
      this.#rentProblems = rent.problems;
      this.#dailyRent = rent.dailyCost;
    }
    const balance = await this.#chain.balance();
    return {
      ledger,
      attempts,
      problems: this.#problems(ledger, balance),
      tracked: this.#market.size,
      rent,
    };
  }

  async #holdings(contracts: Watched): Promise<Holdings> {
    for (const [id, token] of this.#redeemable) {
      if ((await this.#chain.claimSupply(token)) === 0n) {
        this.#redeemable.delete(id);
      }
    }
    const live = [...this.#market.values()];
    const series = live.flatMap((entry) =>
      entry.series === null ? [] : [{ id: entry.auction.id, claimToken: entry.series.claimToken }]
    );
    for (const [id, claimToken] of this.#redeemable) {
      series.push({ id, claimToken });
    }
    const roles = [];
    for (const contract of [
      contracts.auction,
      contracts.locker,
      contracts.oracleGuard,
      contracts.timelock,
    ]) {
      roles.push(...(await this.#chain.roles(contract)));
    }
    return {
      ...contracts,
      purchaseTokens: [...this.#purchaseTokens],
      collateralTokens: [...this.#collateralTokens],
      terms: [...this.#terms],
      auctions: live.map((entry) => ({
        id: entry.auction.id,
        cleared: entry.auction.status === "Cleared",
      })),
      series,
      sales: live.flatMap((entry) =>
        [...entry.sales.keys()].map((sale) => ({ series: entry.auction.id, sale }))
      ),
      recorded: live.filter((entry) => entry.recorded).map((entry) => entry.auction.id),
      roles,
    };
  }

  async #discover(): Promise<void> {
    for (;;) {
      const auction = await this.#chain.auction(this.#nextAuction);
      if (auction === null) {
        return;
      }
      this.#market.set(auction.id, tracked(auction));
      this.#purchaseTokens.add(auction.purchase);
      this.#collateralTokens.add(auction.collateral);
      this.#terms.add(auction.termDays);
      this.#nextAuction += 1;
    }
  }

  async #refresh(entry: Tracked): Promise<void> {
    const id = entry.auction.id;
    if (entry.auction.status === "Open") {
      const auction = await this.#chain.auction(id);
      if (auction === null) {
        throw new Error(`auction ${id} disappeared`);
      }
      entry.auction = auction;
      if (auction.status === "Open") {
        return;
      }
    }
    for (let orderId = 0; orderId < entry.auction.nextOrderId; orderId += 1) {
      const known = entry.orders.get(orderId);
      if (known === undefined || !isFinal(known.status)) {
        entry.orders.set(orderId, await this.#chain.order(id, orderId));
      }
    }
    if (!hasSeries(entry.auction)) {
      return;
    }
    const series = await this.#chain.series(id);
    if (series === null) {
      throw new Error(`series ${id} is missing for a cleared auction`);
    }
    entry.series = series;
    for (const owner of borrowers(entry)) {
      if (entry.closedBorrowers.has(owner)) {
        continue;
      }
      if (await this.#chain.hasObligation(id, owner)) {
        entry.obligations.add(owner);
      } else {
        entry.obligations.delete(owner);
        if (bidsFinal(entry, owner)) {
          entry.closedBorrowers.add(owner);
        }
      }
    }
    for (let saleId = 0; saleId < series.nextSaleId; saleId += 1) {
      if (entry.closedSales.has(saleId)) {
        continue;
      }
      const sale = await this.#chain.sale(id, saleId);
      if (sale === null) {
        entry.sales.delete(saleId);
        entry.closedSales.add(saleId);
      } else {
        entry.sales.set(saleId, sale);
      }
    }
  }

  #learn(job: Job, outcome: Outcome, ledger: Ledger): void {
    const name = key(job);
    if (outcome.kind === "refused") {
      this.#dueSince.delete(name);
      if (job.kind === "record" && RECORD_SETTLED.has(outcome.reason)) {
        this.#settleRecord(job.auctionId);
      }
      if (job.kind === "startLiquidation" || job.kind === "restartLiquidation") {
        if (outcome.reason === "OracleFailed") {
          this.#priceRefused.set(job.seriesId, outcome.reason);
        } else {
          this.#priceRefused.delete(job.seriesId);
        }
      }
      return;
    }
    if (outcome.kind === "landed") {
      this.#dueSince.delete(name);
      if (job.kind === "record") {
        this.#settleRecord(job.auctionId);
      }
      return;
    }
    if (!this.#dueSince.has(name)) {
      this.#dueSince.set(name, { kind: job.kind, since: ledger.sequence });
    }
  }

  #settleRecord(auctionId: number): void {
    const entry = this.#market.get(auctionId);
    if (entry !== undefined) {
      entry.recorded = true;
    }
  }

  #problems(ledger: Ledger, balance: bigint): string[] {
    const problems: string[] = [];
    for (const [name, { kind, since }] of this.#dueSince) {
      const waited = ledger.sequence - since;
      if (WATCHED.has(kind) && waited > this.#limits.maxDueLedgers) {
        problems.push(`${name} has been due for ${waited} ledgers`);
      }
    }
    for (const [seriesId, reason] of this.#priceRefused) {
      problems.push(`series ${seriesId}: the guard refused a price (${reason})`);
    }
    if (balance < this.#limits.minBalance) {
      problems.push(`operator balance ${balance} stroops is below ${this.#limits.minBalance}`);
    }
    problems.push(...this.#rentProblems);
    const reserve = this.#dailyRent * RENT_RESERVE_DAYS;
    if (balance < reserve) {
      problems.push(
        `operator balance ${balance} stroops covers fewer than 30 days of rent (${reserve})`
      );
    }
    return problems;
  }
}
