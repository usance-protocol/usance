import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";

import { instanceKey, recordKey } from "../src/adapters/keys.js";
import { affordable, instances, sharedRecords, type Holdings } from "../src/domain/rent.js";

interface Checkpoint {
  name: string;
  owners: { [owner: string]: string };
  auctions: {
    id: number;
    status: string;
    purchase: string;
    collateral: string;
    termDays: number;
  }[];
  series: { id: number; claimToken: string }[];
  sales: { series: number; sale: number }[];
  recorded: number[];
  roles: { owner: string; role: string; accounts: string[] }[];
  calendars: { id: number; openedBefore: number }[];
  markets: { purchase: string; collateral: string; termDays: number }[];
  entries: { owner: string; durability: string; key: string }[];
}

const fixture: { checkpoints: Checkpoint[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, "fixtures/storage.json"), "utf8")
);

const UNWATCHED_GUARD = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFCT4";
const UNWATCHED_TIMELOCK = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYRE5";
const USER_RECORDS = new Set(["Order", "Held", "Obligation", "Balance"]);
const MAY_BE_ABSENT = new Set([
  "Reserve",
  "Recorded",
  "Entries",
  "Role",
  "Paused",
  "Record",
  "Opened",
]);

function strkey(hex: string): string {
  const native: unknown = scValToNative(xdr.ScVal.fromXDR(hex, "hex"));
  if (typeof native !== "string") {
    throw new Error(`${hex} is not an address`);
  }
  return native;
}

function contractHex(owner: string): string {
  return Buffer.from(Address.fromString(owner).toScAddress().toXDR()).toString("hex");
}

function variant(keyHex: string): string {
  const key = xdr.ScVal.fromXDR(keyHex, "hex");
  if (key.type === "scvLedgerKeyContractInstance") {
    return "instance";
  }
  const native: unknown = scValToNative(key);
  return Array.isArray(native) && typeof native[0] === "string" ? native[0] : "unknown";
}

function holdings(checkpoint: Checkpoint): { holdings: Holdings; owners: Map<string, string> } {
  const named = (owner: string) => {
    const hex = checkpoint.owners[owner];
    if (hex === undefined) {
      throw new Error(`no ${owner} in the fixture`);
    }
    return strkey(hex);
  };
  const auction = named("auction");
  const locker = named("locker");
  const rateFeed = named("rateFeed");
  const owners = new Map<string, string>([
    [auction, "auction"],
    [locker, "locker"],
    [rateFeed, "rateFeed"],
  ]);
  const series = checkpoint.series.map(({ id, claimToken }) => {
    const token = strkey(claimToken);
    owners.set(token, `claim:${id}`);
    return { id, claimToken: token };
  });
  return {
    owners,
    holdings: {
      auction,
      locker,
      rateFeed,
      oracleGuard: UNWATCHED_GUARD,
      timelock: UNWATCHED_TIMELOCK,
      purchaseTokens: [...new Set(checkpoint.auctions.map((entry) => strkey(entry.purchase)))],
      collateralTokens: [...new Set(checkpoint.auctions.map((entry) => strkey(entry.collateral)))],
      terms: [...new Set(checkpoint.auctions.map((entry) => entry.termDays))],
      auctions: checkpoint.auctions.map(({ id, status }) => ({
        id,
        cleared: status === "Cleared",
      })),
      series,
      sales: checkpoint.sales,
      recorded: checkpoint.recorded,
      roles: checkpoint.roles.map(({ owner, role, accounts }) => ({
        owner: named(owner),
        role,
        accounts: accounts.map(strkey),
      })),
      markets: checkpoint.markets.map(({ purchase, collateral, termDays }) => ({
        purchase: strkey(purchase),
        collateral: strkey(collateral),
        termDays,
      })),
      calendars: checkpoint.calendars,
    },
  };
}

function entryId(owner: string, keyHex: string): string {
  return `${owner} ${keyHex}`;
}

describe("rent keys", () => {
  for (const checkpoint of fixture.checkpoints) {
    it(`finds every shared record the contracts hold (${checkpoint.name})`, () => {
      const { holdings: held, owners } = holdings(checkpoint);
      const derived = new Map<string, string>();
      for (const record of sharedRecords(held)) {
        const owner = owners.get(record.owner);
        if (owner === undefined) {
          continue;
        }
        const key = recordKey(record).value;
        if (!("key" in key)) {
          throw new Error("not a contract data key");
        }
        derived.set(
          entryId(owner, Buffer.from(key.key.toXDR()).toString("hex")),
          record.parts[0] && "symbol" in record.parts[0] ? record.parts[0].symbol : ""
        );
      }
      for (const contract of instances(held)) {
        const owner = owners.get(contract);
        const key = instanceKey(contract).value;
        if (owner !== undefined && "key" in key) {
          derived.set(entryId(owner, Buffer.from(key.key.toXDR()).toString("hex")), "instance");
        }
      }

      const held_ = checkpoint.entries.filter((entry) => !USER_RECORDS.has(variant(entry.key)));
      const missed = held_.filter((entry) => !derived.has(entryId(entry.owner, entry.key)));
      expect([...new Set(missed.map((entry) => `${entry.owner} ${variant(entry.key)}`))]).toEqual(
        checkpoint.entries.some((entry) => variant(entry.key) === "Node") ? ["auction Node"] : []
      );

      const present = new Set(
        checkpoint.entries.map((entry) => entry.key && entryId(entry.owner, entry.key))
      );
      const extra = [...derived].filter(([id]) => !present.has(id)).map(([, name]) => name);
      expect(extra.filter((name) => !MAY_BE_ABSENT.has(name))).toEqual([]);
      expect(checkpoint.entries.every((entry) => entry.durability === "persistent")).toBe(true);
    });
  }
});

describe("affordable", () => {
  it("extends all the way when the fee fits, and only as far as the ceiling pays when it does not", () => {
    expect(affordable(100, 1_100, 50n, 50)).toBe(1_100);
    expect(affordable(100, 1_100, 200n, 50)).toBe(350);
    expect(affordable(100, 1_100, 1_000_000n, 50)).toBeNull();
  });
});
