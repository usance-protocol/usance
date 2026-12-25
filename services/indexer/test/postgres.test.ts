import { randomBytes } from "node:crypto";

import { StrKey } from "@stellar/stellar-sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { decoder } from "../src/adapters/decode.js";
import { ArchiveError, PostgresArchive } from "../src/adapters/postgres/store.js";
import { fold } from "../src/domain/fold.js";
import { Indexer, IndexerStop, type Contracts } from "../src/indexer.js";
import type { ArchivedEvent } from "../src/ports/archive.js";
import type { Projection } from "../src/ports/projection.js";
import type { SourceEvent } from "../src/ports/source.js";
import { testDatabase, type TestDatabase } from "./support/database.js";
import { contracts as fixture, network, rawEvents } from "./support/fixture.js";
import { foldedInMemory } from "./support/folded.js";
import type { MemoryProjection } from "./support/memory.js";
import { FixtureSource } from "./support/source.js";

const silent = () => StrKey.encodeContract(randomBytes(32));
const contracts: Contracts = {
  auction: fixture.auction,
  locker: fixture.locker,
  rateFeed: fixture.rateFeed,
  oracleGuard: silent(),
  timelock: silent(),
  lendVault: silent(),
};
const FIRST = Math.min(...rawEvents.map((event) => event.ledger));
const LAST = Math.max(...rawEvents.map((event) => event.ledger));
const decode = decoder(network);

function archivedFrom(event: SourceEvent, source: "auction"): ArchivedEvent {
  const decoded = decode(source, event);
  if (decoded === undefined) {
    throw new Error(`fixture event ${event.id} does not decode`);
  }
  return { ...event, source, decoded: { ...event, decoded } };
}

async function drain(indexer: Indexer) {
  for (let steps = 0; steps < 100; steps += 1) {
    if ((await indexer.step()).kind === "idle") {
      return;
    }
  }
  throw new Error("the indexer never caught up");
}

async function expectSameAs(memory: MemoryProjection, archive: PostgresArchive) {
  await archive.projection(async (stored: Projection) => {
    for (const row of memory.auctions.values())
      expect(await stored.auction(row.auctionId)).toEqual(row);
    for (const row of memory.orders.values())
      expect(await stored.order(row.auctionId, row.owner, row.commitment)).toEqual(row);
    for (const row of memory.seriesRows.values())
      expect(await stored.series(row.seriesId)).toEqual(row);
    for (const row of memory.obligations.values())
      expect(await stored.obligation(row.seriesId, row.borrower)).toEqual(row);
    for (const row of memory.sales.values())
      expect(await stored.sale(row.seriesId, row.saleId)).toEqual(row);
    for (const row of memory.claimBalances.values())
      expect(await stored.claimBalance(row.seriesId, row.holder)).toEqual(row);
    for (const row of memory.helds.values())
      expect(await stored.held(row.market, row.token, row.owner)).toEqual(row);
    for (const row of memory.reserves.values())
      expect(await stored.reserve(row.market, row.token)).toEqual(row);
    for (const row of memory.claimTokens.values())
      expect(await stored.claimToken(row.contract)).toEqual(row);
  });
  const snapshot = await archive.snapshot();
  expect(snapshot.auctions).toHaveLength(memory.auctions.size);
  expect(snapshot.orders).toHaveLength(memory.orders.size);
  expect(snapshot.sales).toHaveLength(memory.sales.size);
  expect(snapshot.claim_balances).toHaveLength(memory.claimBalances.size);
  expect(snapshot.rates).toHaveLength(memory.rates.length);
}

describe("the indexer on a real Postgres", () => {
  let database: TestDatabase;
  let archive: PostgresArchive;

  beforeEach(async () => {
    database = await testDatabase();
    archive = await PostgresArchive.connect(database.url);
  });

  afterEach(async () => {
    await archive.close();
    await database.drop();
  });

  it("indexes the whole lifecycle and holds exactly what folding the contracts' events gives", async () => {
    const source = new FixtureSource();
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await drain(indexer);
    expect(indexer.position).toBe(LAST + 1);
    expect(await archive.claimTokens()).toHaveLength(fixture.claimTokens.length);
    await expectSameAs((await foldedInMemory()).store, archive);
  });

  it("reaches the same tables when the chain grows one ledger at a time", async () => {
    const source = new FixtureSource();
    source.latest = FIRST;
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    while (source.latest <= LAST) {
      await drain(indexer);
      source.latest += 1;
    }
    await expectSameAs((await foldedInMemory()).store, archive);
    const discovering = source.requests.filter((request) =>
      fixture.claimTokens.some((token) => request.contracts.includes(token))
    );
    expect(discovering.length).toBeGreaterThan(0);
  });

  it("ignores a window it has already stored and rebuilds the same tables from its own archive", async () => {
    const indexer = await Indexer.open(
      new FixtureSource(),
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await drain(indexer);
    const before = await archive.snapshot();
    const again = rawEvents
      .filter((event) => event.contract === contracts.auction)
      .map((event) => archivedFrom(event, "auction"));
    expect(await archive.commit({ events: again, next: indexer.position }, fold)).toEqual([]);
    expect(await archive.snapshot()).toEqual(before);
    expect(await indexer.rebuild()).toBeGreaterThan(100);
    expect(await archive.snapshot()).toEqual(before);
  });

  it("resumes exactly where it stopped after a restart", async () => {
    const source = new FixtureSource();
    source.latest = FIRST + 3;
    const first = await Indexer.open(source, archive, decode, network.passphrase, contracts, FIRST);
    await drain(first);
    await archive.close();
    archive = await PostgresArchive.connect(database.url);
    const second = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    expect(second.position).toBe(FIRST + 4);
    source.latest = LAST;
    await drain(second);
    await expectSameAs((await foldedInMemory()).store, archive);
  });

  it("stores nothing from a window whose fold fails part way", async () => {
    const deployment = { network: network.passphrase, contracts: { ...contracts } };
    await archive.open(deployment, FIRST);
    const auctionEvents = rawEvents
      .filter((event) => event.contract === contracts.auction)
      .map((event) => archivedFrom(event, "auction"));
    const firstSettled = auctionEvents.findIndex(
      (event) => event.decoded?.decoded.event.name === "Settled"
    );
    const events = auctionEvents.slice(0, firstSettled);
    await expect(
      archive.commit({ events, next: LAST + 1 }, async (projection, event) => {
        await fold(projection, event);
        if (event.decoded.event.name === "Revealed") {
          throw new Error("power cut");
        }
      })
    ).rejects.toThrow("power cut");
    expect(Object.values(await archive.snapshot()).every((rows) => rows.length === 0)).toBe(true);
    expect(await archive.open(deployment, FIRST)).toBe(FIRST);
    expect(await archive.commit({ events, next: LAST + 1 }, fold)).toHaveLength(events.length);
  });

  it("refuses an event from a contract it did not ask for", async () => {
    const first = rawEvents.find((event) => event.contract === contracts.auction);
    if (first === undefined) throw new Error("the fixture has no auction event");
    const intruder: SourceEvent = { ...first, contract: silent() };
    const source = new FixtureSource(rawEvents, FIRST, () => [intruder]);
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await expect(indexer.step()).rejects.toThrow(IndexerStop);
    expect(indexer.position).toBe(FIRST);
    expect((await archive.snapshot()).auctions).toEqual([]);
  });

  it("refuses an event outside the window it asked for", async () => {
    const late = rawEvents.find((event) => event.contract === contracts.auction);
    if (late === undefined) throw new Error("the fixture has no auction event");
    const source = new FixtureSource(rawEvents, FIRST, (_from, to) => [{ ...late, ledger: to }]);
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await expect(indexer.step()).rejects.toThrow(IndexerStop);
    expect(indexer.position).toBe(FIRST);
  });

  it("adds no claim token for a series announced by any contract but the locker", async () => {
    const opened = rawEvents.filter(
      (event) =>
        event.contract === contracts.locker &&
        decode("locker", event)?.event.name === "SeriesOpened"
    );
    expect(opened.length).toBeGreaterThan(0);
    const forged = opened.map((event) => ({ ...event, contract: contracts.auction }));
    const others = rawEvents.filter((event) => event.contract !== contracts.locker);
    const source = new FixtureSource([...others, ...forged], FIRST);
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await drain(indexer).catch(() => undefined);
    expect(await archive.claimTokens()).toEqual([]);
  });

  it("stops instead of skipping ledgers the RPC no longer has", async () => {
    const source = new FixtureSource(rawEvents, FIRST + 1);
    const indexer = await Indexer.open(
      source,
      archive,
      decode,
      network.passphrase,
      contracts,
      FIRST
    );
    await expect(indexer.step()).rejects.toThrow(/older than the RPC's oldest ledger/);
  });

  it("refuses to mix another network or deployment into the same database", async () => {
    await Indexer.open(new FixtureSource(), archive, decode, network.passphrase, contracts, FIRST);
    await expect(
      Indexer.open(
        new FixtureSource(),
        archive,
        decode,
        "Public Global Stellar Network ; September 2015",
        contracts,
        FIRST
      )
    ).rejects.toThrow(ArchiveError);
    await expect(
      Indexer.open(
        new FixtureSource(),
        archive,
        decode,
        network.passphrase,
        { ...contracts, auction: silent() },
        FIRST
      )
    ).rejects.toThrow(ArchiveError);
  });
});
