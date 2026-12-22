import { readFileSync } from "node:fs";

import { StrKey, scValToNative, xdr } from "@stellar/stellar-sdk";
import { auction, locker, rateFeed } from "@usance/sdk";

import { decoder } from "../../src/adapters/decode.js";
import type { ChainEvent, Source } from "../../src/domain/events.js";
import type { Projection } from "../../src/ports/projection.js";

interface FixtureEvent {
  ledger: number;
  closedAt: number;
  tx: number;
  index: number;
  contract: string;
  name: string;
  topics: string[];
  data: string;
}

interface FixtureFile {
  contracts: {
    auction: string;
    locker: string;
    rateFeed: string;
    usdc: string;
    claimTokens: string[];
  };
  events: FixtureEvent[];
  state: Record<string, string>;
}

export const network = {
  passphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org",
};

const file = JSON.parse(
  readFileSync(new URL("../fixtures/lifecycle.json", import.meta.url), "utf8")
) as FixtureFile;

const contract = (hex: string) => StrKey.encodeContract(Buffer.from(hex, "hex"));
const base64 = (hex: string) => Buffer.from(hex, "hex").toString("base64");

export const contracts = {
  auction: contract(file.contracts.auction),
  locker: contract(file.contracts.locker),
  rateFeed: contract(file.contracts.rateFeed),
  claimTokens: file.contracts.claimTokens.map(contract),
  usdc: scValToNative(xdr.ScVal.fromXDR(file.contracts.usdc, "hex")) as string,
};

export const state = file.state;

export interface RawFixtureEvent {
  id: string;
  ledger: number;
  closedAt: bigint;
  txHash: string;
  contract: string;
  topics: string[];
  value: string;
}

export const rawEvents: RawFixtureEvent[] = file.events.map((event) => ({
  id: `${((BigInt(event.ledger) << 32n) | (BigInt(event.tx + 1) << 12n)).toString().padStart(19, "0")}-${event.index.toString().padStart(10, "0")}`,
  ledger: event.ledger,
  closedAt: BigInt(event.closedAt),
  txHash: `${event.ledger.toString(16).padStart(8, "0")}${event.tx.toString(16).padStart(56, "0")}`,
  contract: contract(event.contract),
  topics: event.topics.map(base64),
  value: base64(event.data),
}));

const fixed: Record<string, Source> = {
  [contracts.auction]: "auction",
  [contracts.locker]: "locker",
  [contracts.rateFeed]: "rateFeed",
};

export async function sourceOf(store: Projection, contractId: string): Promise<Source | undefined> {
  return fixed[contractId] ?? ((await store.claimToken(contractId)) ? "claim" : undefined);
}

const decode = decoder(network);

export function chainEvent(raw: RawFixtureEvent, source: Source): ChainEvent {
  const decoded = decode(source, raw);
  if (decoded === undefined) {
    throw new Error(`event ${raw.id} from ${source} did not decode`);
  }
  return {
    id: raw.id,
    ledger: raw.ledger,
    closedAt: raw.closedAt,
    txHash: raw.txHash,
    contract: raw.contract,
    decoded,
  };
}

const clients = {
  auction: new auction.Client({
    contractId: contracts.auction,
    networkPassphrase: network.passphrase,
    rpcUrl: network.rpcUrl,
  }),
  locker: new locker.Client({
    contractId: contracts.locker,
    networkPassphrase: network.passphrase,
    rpcUrl: network.rpcUrl,
  }),
  rateFeed: new rateFeed.Client({
    contractId: contracts.rateFeed,
    networkPassphrase: network.passphrase,
    rpcUrl: network.rpcUrl,
  }),
};

export function returned<T>(of: keyof typeof clients, fn: string, hex: string): T {
  const spec = clients[of].spec;
  const output = spec.getFunc(fn).outputs[0];
  if (output === undefined) {
    throw new Error(`${fn} returns nothing`);
  }
  const type =
    output.type === "scSpecTypeResult"
      ? output.result.okType
      : output.type === "scSpecTypeOption"
        ? output.option.valueType
        : output;
  return spec.scValToNative<T>(xdr.ScVal.fromXDR(hex, "hex"), type);
}

export function native<T>(hex: string): T {
  return scValToNative(xdr.ScVal.fromXDR(hex, "hex")) as T;
}
