import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { StrKey, scValToNative, xdr } from "@stellar/stellar-sdk";

import { decoder } from "../../src/adapters/decode.js";
import { PostgresArchive } from "../../src/adapters/postgres/store.js";
import { Indexer } from "../../src/indexer.js";
import type { SourceEvent } from "../../src/ports/source.js";
import { network } from "./fixture.js";
import { FixtureSource } from "./source.js";

interface VaultFixture {
  contracts: { lendVault: string };
  events: {
    ledger: number;
    closedAt: number;
    tx: number;
    index: number;
    contract: string;
    topics: string[];
    data: string;
  }[];
  state: Record<string, string>;
}

export const vaultFile = JSON.parse(
  readFileSync(new URL("../fixtures/vault.json", import.meta.url), "utf8")
) as VaultFixture;
const contract = (hex: string) => StrKey.encodeContract(Buffer.from(hex, "hex"));
const base64 = (hex: string) => Buffer.from(hex, "hex").toString("base64");
export const VAULT = contract(vaultFile.contracts.lendVault);
export const vaultEvents: SourceEvent[] = vaultFile.events.map((event) => ({
  id: `${((BigInt(event.ledger) << 32n) | (1n << 12n)).toString().padStart(19, "0")}-${event.index.toString().padStart(10, "0")}`,
  ledger: event.ledger,
  closedAt: BigInt(event.closedAt),
  txHash: event.ledger.toString(16).padStart(64, "0"),
  contract: contract(event.contract),
  topics: event.topics.map(base64),
  value: base64(event.data),
}));

export function vaultView<T>(key: string): T {
  const hex = vaultFile.state[key];
  if (hex === undefined) throw new Error(`the vault fixture has no ${key}`);
  return scValToNative(xdr.ScVal.fromXDR(hex, "hex")) as T;
}

export function addressOf(key: string): string {
  return scValToNative(xdr.ScVal.fromXDR(key, "hex")) as string;
}

export async function indexVault(url: string): Promise<void> {
  const archive = await PostgresArchive.connect(url);
  try {
    const first = Math.min(...vaultEvents.map((event) => event.ledger));
    const silent = () => StrKey.encodeContract(randomBytes(32));
    const indexer = await Indexer.open(
      new FixtureSource(vaultEvents, first),
      archive,
      decoder(network),
      network.passphrase,
      {
        auction: silent(),
        locker: silent(),
        rateFeed: silent(),
        oracleGuard: silent(),
        timelock: silent(),
        lendVault: VAULT,
      },
      first
    );
    for (let steps = 0; steps < 100; steps += 1) {
      if ((await indexer.step()).kind === "idle") return;
    }
    throw new Error("the indexer never caught up with the vault run");
  } finally {
    await archive.close();
  }
}
