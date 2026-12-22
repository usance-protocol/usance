import {
  Account,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  type Transaction,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";

import { deliver, type Network, type Seen, type Sent } from "../src/adapters/deliver.js";

const EXPIRY = 2_000n;

function signed(maxTime: bigint | null = EXPIRY): Transaction {
  const source = Keypair.random();
  const builder = new TransactionBuilder(new Account(source.publicKey(), "41"), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
    ...(maxTime === null ? {} : { timebounds: { minTime: 0, maxTime: Number(maxTime) } }),
  }).addOperation(Operation.bumpSequence({ bumpTo: "42" }));
  if (maxTime === null) {
    builder.setTimeout(0);
  }
  const transaction = builder.build();
  transaction.sign(source);
  return transaction;
}

class Script implements Network {
  readonly sent: string[] = [];
  readonly looked: string[] = [];
  pauses = 0;
  readonly #sends: Sent[];
  readonly #looks: Seen[];

  constructor(sends: Sent[], looks: Seen[]) {
    this.#sends = sends;
    this.#looks = looks;
  }

  async send(transaction: Transaction): Promise<Sent> {
    this.sent.push(Buffer.from(transaction.hash()).toString("hex"));
    return next(this.#sends, "send");
  }

  async look(hash: string): Promise<Seen> {
    this.looked.push(hash);
    return next(this.#looks, "look");
  }

  async pause(): Promise<void> {
    this.pauses += 1;
  }
}

function next<T>(queue: T[], what: string): T {
  const item = queue.shift();
  if (item === undefined) {
    throw new Error(`unexpected ${what}`);
  }
  return item;
}

const missing = (latestCloseTime: bigint): Seen => ({ status: "NOT_FOUND", latestCloseTime });

describe("deliver", () => {
  it("waits for the transaction to land", async () => {
    const tx = signed();
    const net = new Script(
      [{ status: "PENDING" }],
      [missing(1_000n), missing(1_005n), { status: "SUCCESS", ledger: 7 }]
    );
    const hash = Buffer.from(tx.hash()).toString("hex");
    expect(await deliver(net, tx)).toEqual({ kind: "landed", hash, ledger: 7 });
    expect(net.sent).toEqual([hash]);
    expect(net.pauses).toBe(2);
  });

  it("keeps waiting while a ledger at the expiry could still include it, and calls it final only after", async () => {
    const tx = signed();
    const hash = Buffer.from(tx.hash()).toString("hex");
    const landsAtExpiry = new Script(
      [{ status: "PENDING" }],
      [missing(EXPIRY), { status: "SUCCESS", ledger: 9 }]
    );
    expect(await deliver(landsAtExpiry, tx)).toEqual({ kind: "landed", hash, ledger: 9 });

    const lost = new Script([{ status: "PENDING" }], [missing(EXPIRY), missing(EXPIRY + 1n)]);
    expect(await deliver(lost, tx)).toEqual({ kind: "expired", hash });
    expect(lost.sent).toHaveLength(1);
  });

  it("sends the same transaction again after TRY_AGAIN_LATER, never a new one", async () => {
    const tx = signed();
    const hash = Buffer.from(tx.hash()).toString("hex");
    const net = new Script(
      [{ status: "TRY_AGAIN_LATER" }, { status: "TRY_AGAIN_LATER" }, { status: "PENDING" }],
      [missing(1_000n), missing(1_005n), { status: "SUCCESS", ledger: 3 }]
    );
    expect(await deliver(net, tx)).toEqual({ kind: "landed", hash, ledger: 3 });
    expect(net.sent).toEqual([hash, hash, hash]);
  });

  it("stops sending once a queued copy can no longer land", async () => {
    const tx = signed();
    const net = new Script(
      [{ status: "TRY_AGAIN_LATER" }, { status: "TRY_AGAIN_LATER" }],
      [missing(1_995n), missing(EXPIRY + 5n)]
    );
    expect(await deliver(net, tx)).toEqual({
      kind: "expired",
      hash: Buffer.from(tx.hash()).toString("hex"),
    });
    expect(net.sent).toHaveLength(2);
  });

  it("tries a queued copy again while a ledger at its expiry could still include it", async () => {
    const tx = signed();
    const hash = Buffer.from(tx.hash()).toString("hex");
    const net = new Script(
      [{ status: "TRY_AGAIN_LATER" }, { status: "PENDING" }],
      [missing(EXPIRY), { status: "SUCCESS", ledger: 6 }]
    );
    expect(await deliver(net, tx)).toEqual({ kind: "landed", hash, ledger: 6 });
    expect(net.sent).toEqual([hash, hash]);
  });

  it("finds a copy that landed while the queue answered TRY_AGAIN_LATER", async () => {
    const tx = signed();
    const net = new Script([{ status: "TRY_AGAIN_LATER" }], [{ status: "SUCCESS", ledger: 4 }]);
    expect(await deliver(net, tx)).toEqual({
      kind: "landed",
      hash: Buffer.from(tx.hash()).toString("hex"),
      ledger: 4,
    });
  });

  it("reports a refused send without polling, and a failure with its reason", async () => {
    const tx = signed();
    const hash = Buffer.from(tx.hash()).toString("hex");
    const refused = new Script([{ status: "ERROR", reason: "txBadSeq" }], []);
    expect(await deliver(refused, tx)).toEqual({ kind: "rejected", hash, reason: "txBadSeq" });
    expect(refused.looked).toEqual([]);

    const failed = new Script(
      [{ status: "DUPLICATE" }],
      [{ status: "FAILED", ledger: 5, reason: "txFailed" }]
    );
    expect(await deliver(failed, tx)).toEqual({
      kind: "failed",
      hash,
      ledger: 5,
      reason: "txFailed",
    });
  });

  it("refuses a transaction that never expires", async () => {
    await expect(deliver(new Script([], []), signed(null))).rejects.toThrow("must expire");
  });
});
