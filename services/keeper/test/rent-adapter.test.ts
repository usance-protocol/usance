import {
  Account,
  Address,
  Keypair,
  Networks,
  SorobanDataBuilder,
  StrKey,
  rpc,
  xdr,
  type Transaction,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";

import type { Network, Seen, Sent } from "../src/adapters/deliver.js";
import { instanceKey } from "../src/adapters/keys.js";
import { MAX_TRANSACTION_FEE, RpcRent, type RentServer } from "../src/adapters/rent.js";
import { DAY_LEDGERS, EXTEND_TO_LEDGERS, type Holdings } from "../src/domain/rent.js";

const LATEST = 1_000;
const LIVE_FOR = 7 * DAY_LEDGERS;
const contract = (seed: number) => StrKey.encodeContract(Buffer.alloc(32, seed));
const AUCTION = contract(1);
const OTHERS = [contract(2), contract(3), contract(4), contract(5)];

function holdings(): Holdings {
  const [locker = "", rateFeed = "", oracleGuard = "", timelock = ""] = OTHERS;
  return {
    auction: AUCTION,
    locker,
    rateFeed,
    oracleGuard,
    timelock,
    purchaseTokens: [],
    collateralTokens: [],
    terms: [],
    auctions: [],
    series: [],
    sales: [],
    recorded: [],
    roles: [],
    markets: [],
    calendars: [],
  };
}

class Quotes implements RentServer {
  readonly quoted: bigint[] = [];
  readonly #perLedger: bigint;

  constructor(perLedger: bigint) {
    this.#perLedger = perLedger;
  }

  async getLedgerEntries(...keys: xdr.LedgerKey[]): Promise<rpc.Api.GetLedgerEntriesResponse> {
    const wanted = instanceKey(AUCTION).toXDR("base64");
    const entries = keys
      .filter((key) => key.toXDR("base64") === wanted)
      .map((key) => ({
        key,
        val: xdr.LedgerEntryData.contractData(
          new xdr.ContractDataEntry({
            ext: xdr.ExtensionPoint.fromXDR("AAAAAA==", "base64"),
            contract: new Address(AUCTION).toScAddress(),
            key: xdr.ScVal.scvLedgerKeyContractInstance(),
            durability: xdr.ContractDataDurability.persistent,
            val: xdr.ScVal.scvU32(1),
          })
        ),
        liveUntilLedgerSeq: LATEST + LIVE_FOR,
      }));
    return { entries, latestLedger: LATEST };
  }

  async getLatestLedger(): Promise<rpc.Api.GetLatestLedgerResponse> {
    return { id: "", sequence: LATEST, protocolVersion: "30" } as rpc.Api.GetLatestLedgerResponse;
  }

  async getAccount(address: string): Promise<Account> {
    return new Account(address, "41");
  }

  async simulateTransaction(
    transaction: Transaction
  ): Promise<rpc.Api.SimulateTransactionResponse> {
    const operation = transaction.operations[0];
    const extendTo = operation?.type === "extendFootprintTtl" ? operation.extendTo : 0;
    const fee = BigInt(extendTo - LIVE_FOR) * this.#perLedger;
    this.quoted.push(fee);
    return {
      id: "1",
      latestLedger: LATEST,
      events: [],
      _parsed: true,
      transactionData: new SorobanDataBuilder().setResourceFee(fee.toString()),
      minResourceFee: fee.toString(),
    };
  }
}

class Ledger implements Network {
  readonly fees: number[] = [];

  async send(transaction: Transaction): Promise<Sent> {
    this.fees.push(Number(transaction.fee));
    return { status: "PENDING" };
  }

  async look(): Promise<Seen> {
    return { status: "SUCCESS", ledger: LATEST + 1 };
  }

  async pause(): Promise<void> {}
}

const connection = { rpcUrl: "http://localhost:8000/rpc", passphrase: Networks.TESTNET };
const CEILING = 1_000_000_000;

describe("RpcRent", () => {
  it("shortens an extension whose full fee would not even fit a transaction, and pays within the ceiling", async () => {
    const perLedger = 10_000n;
    const fullFee = BigInt(EXTEND_TO_LEDGERS - LIVE_FOR) * perLedger;
    expect(fullFee > BigInt(MAX_TRANSACTION_FEE)).toBe(true);
    const server = new Quotes(perLedger);
    const ledger = new Ledger();
    const rent = new RpcRent(connection, server, Keypair.random(), ledger, CEILING);

    const report = await rent.pass(holdings());

    expect(server.quoted[0]).toBe(fullFee);
    expect(report.problems).toEqual([]);
    expect(report.extended).toBe(1);
    expect(report.paid <= BigInt(CEILING)).toBe(true);
    expect(ledger.fees).toHaveLength(1);
    expect(ledger.fees[0]).toBeLessThanOrEqual(CEILING);
  });

  it("sends nothing and reports a problem when even the shortest extension costs too much", async () => {
    const ledger = new Ledger();
    const rent = new RpcRent(connection, new Quotes(10n ** 12n), Keypair.random(), ledger, 100);
    const report = await rent.pass(holdings());
    expect(ledger.fees).toEqual([]);
    expect(report.extended).toBe(0);
    expect(report.problems).toEqual(["rent for one entry costs more than the ceiling 100"]);
  });

  it("refuses a ceiling a transaction's fee field cannot hold", () => {
    expect(
      () =>
        new RpcRent(
          connection,
          new Quotes(1n),
          Keypair.random(),
          new Ledger(),
          MAX_TRANSACTION_FEE + 1
        )
    ).toThrow("cannot fit a transaction");
  });
});
