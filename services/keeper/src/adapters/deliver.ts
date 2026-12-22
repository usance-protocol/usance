import type { Transaction } from "@stellar/stellar-sdk";

import type { Outcome } from "../ports/submitter.js";

export type Sent =
  { status: "PENDING" | "DUPLICATE" | "TRY_AGAIN_LATER" } | { status: "ERROR"; reason: string };

export type Seen =
  | { status: "SUCCESS"; ledger: number }
  | { status: "FAILED"; ledger: number; reason: string }
  | { status: "NOT_FOUND"; latestCloseTime: bigint };

export interface Network {
  send(transaction: Transaction): Promise<Sent>;
  look(hash: string): Promise<Seen>;
  pause(): Promise<void>;
}

export async function deliver(network: Network, transaction: Transaction): Promise<Outcome> {
  const hash = Buffer.from(transaction.hash()).toString("hex");
  const bound = transaction.timeBounds?.maxTime;
  if (bound === undefined || bound === "0") {
    throw new Error("a keeper transaction must expire");
  }
  const expiry = BigInt(bound);
  for (;;) {
    const sent = await network.send(transaction);
    if (sent.status === "ERROR") {
      return { kind: "rejected", hash, reason: sent.reason };
    }
    if (sent.status !== "TRY_AGAIN_LATER") {
      break;
    }
    const seen = await network.look(hash);
    if (seen.status !== "NOT_FOUND") {
      return settled(hash, seen);
    }
    if (seen.latestCloseTime > expiry) {
      return { kind: "expired", hash };
    }
    await network.pause();
  }
  for (;;) {
    const seen = await network.look(hash);
    if (seen.status !== "NOT_FOUND") {
      return settled(hash, seen);
    }
    if (seen.latestCloseTime > expiry) {
      return { kind: "expired", hash };
    }
    await network.pause();
  }
}

function settled(hash: string, seen: Exclude<Seen, { status: "NOT_FOUND" }>): Outcome {
  return seen.status === "SUCCESS"
    ? { kind: "landed", hash, ledger: seen.ledger }
    : { kind: "failed", hash, ledger: seen.ledger, reason: seen.reason };
}
