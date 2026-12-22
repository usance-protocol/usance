import {
  Keypair,
  Operation,
  rpc,
  SorobanDataBuilder,
  TransactionBuilder,
  type xdr,
} from "@stellar/stellar-sdk";

import {
  DAY_LEDGERS,
  EXTEND_TO_LEDGERS,
  KEEP_ABOVE_LEDGERS,
  affordable,
  instances,
  sharedRecords,
  type Holdings,
} from "../domain/rent.js";
import type { Rent, RentReport } from "../ports/rent.js";
import { deliver, type Network } from "./deliver.js";
import { codeKey, instanceKey, recordKey } from "./keys.js";
import type { Connection } from "./rpc.js";

const DATA_KEYS_PER_READ = 200;
const CODE_KEYS_PER_READ = 4;
const KEYS_PER_EXTENSION = 100;
const TIMEOUT_SECONDS = 30;

export type RentServer = Pick<
  rpc.Server,
  "getLedgerEntries" | "getLatestLedger" | "getAccount" | "simulateTransaction"
>;

const INCLUSION_FEE = 100;
export const MAX_TRANSACTION_FEE = 4_294_967_295;

interface Live {
  key: xdr.LedgerKey;
  liveFor: number;
}

export class RpcRent implements Rent {
  readonly #connection: Connection;
  readonly #server: RentServer;
  readonly #network: Network;
  readonly #keypair: Keypair;
  readonly #ceiling: number;
  readonly #dailyRates = new Map<string, bigint>();

  constructor(
    connection: Connection,
    server: RentServer,
    keypair: Keypair,
    network: Network,
    ceiling: number
  ) {
    if (ceiling > MAX_TRANSACTION_FEE) {
      throw new Error(
        `a rent ceiling above ${MAX_TRANSACTION_FEE} stroops cannot fit a transaction`
      );
    }
    this.#connection = connection;
    this.#server = server;
    this.#network = network;
    this.#keypair = keypair;
    this.#ceiling = ceiling;
  }

  async pass(holdings: Holdings): Promise<RentReport> {
    const data = [
      ...instances(holdings).map(instanceKey),
      ...sharedRecords(holdings).map(recordKey),
    ];
    const found = await this.#read(data, DATA_KEYS_PER_READ);
    const codes = new Map<string, xdr.LedgerKey>();
    for (const entry of found) {
      const hash = wasmHash(entry.val);
      if (hash !== null) {
        const key = codeKey(hash);
        codes.set(key.toXDR("hex"), key);
      }
    }
    const latest = (await this.#server.getLatestLedger()).sequence;
    const live = (entries: rpc.Api.LedgerEntryResult[]): Live[] =>
      entries.map((entry) => ({
        key: entry.key,
        liveFor: (entry.liveUntilLedgerSeq ?? latest) - latest,
      }));
    const dataDue = live(found).filter((entry) => entry.liveFor < KEEP_ABOVE_LEDGERS);
    const codeDue = live(await this.#read([...codes.values()], CODE_KEYS_PER_READ)).filter(
      (entry) => entry.liveFor < KEEP_ABOVE_LEDGERS
    );

    const report: RentReport = { extended: 0, paid: 0n, dailyCost: 0n, problems: [] };
    const groups = [...chunks(dataDue, KEYS_PER_EXTENSION), ...codeDue.map((entry) => [entry])];
    while (groups.length > 0) {
      const group = groups.shift();
      if (group === undefined) {
        break;
      }
      const done = await this.#extend(group, report);
      if (done === "split") {
        const half = Math.ceil(group.length / 2);
        groups.unshift(group.slice(0, half), group.slice(half));
      }
    }
    for (const entry of [...live(found), ...codeDue]) {
      report.dailyCost += this.#dailyRates.get(entry.key.toXDR("hex")) ?? 0n;
    }
    return report;
  }

  async #extend(group: Live[], report: RentReport): Promise<"done" | "split"> {
    const shortest = Math.min(...group.map((entry) => entry.liveFor));
    let target = EXTEND_TO_LEDGERS;
    for (let tries = 0; tries < 4; tries += 1) {
      const quote = await this.#quote(group, target);
      const fee = quote.fee;
      if (fee <= BigInt(this.#ceiling)) {
        const prepared = quote.build();
        prepared.sign(this.#keypair);
        const outcome = await deliver(this.#network, prepared);
        if (outcome.kind !== "landed") {
          report.problems.push(`a rent extension of ${group.length} entries was ${outcome.kind}`);
          return "done";
        }
        report.extended += group.length;
        report.paid += fee;
        const days = BigInt(Math.max(1, Math.floor((target - shortest) / DAY_LEDGERS)));
        for (const entry of group) {
          this.#dailyRates.set(entry.key.toXDR("hex"), fee / days / BigInt(group.length));
        }
        return "done";
      }
      if (group.length > 1) {
        return "split";
      }
      const reach = affordable(shortest, target, fee, this.#ceiling);
      if (reach === null || reach === target) {
        break;
      }
      target = reach;
    }
    report.problems.push(`rent for one entry costs more than the ceiling ${this.#ceiling}`);
    return "done";
  }

  async #quote(group: Live[], extendTo: number) {
    const account = await this.#server.getAccount(this.#keypair.publicKey());
    const transaction = new TransactionBuilder(account, {
      fee: String(INCLUSION_FEE),
      networkPassphrase: this.#connection.passphrase,
    })
      .setSorobanData(new SorobanDataBuilder().setReadOnly(group.map((entry) => entry.key)).build())
      .addOperation(Operation.extendFootprintTtl({ extendTo }))
      .setTimeout(TIMEOUT_SECONDS)
      .build();
    const simulation = await this.#server.simulateTransaction(transaction);
    if (!rpc.Api.isSimulationSuccess(simulation)) {
      throw new Error(`a rent extension did not simulate: ${JSON.stringify(simulation)}`);
    }
    return {
      fee: BigInt(INCLUSION_FEE) + BigInt(simulation.minResourceFee),
      build: () => rpc.assembleTransaction(transaction, simulation).build(),
    };
  }

  async #read(keys: xdr.LedgerKey[], perRead: number): Promise<rpc.Api.LedgerEntryResult[]> {
    const found: rpc.Api.LedgerEntryResult[] = [];
    for (const batch of chunks(keys, perRead)) {
      found.push(...(await this.#server.getLedgerEntries(...batch)).entries);
    }
    return found;
  }
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    out.push(items.slice(start, start + size));
  }
  return out;
}

function wasmHash(data: xdr.LedgerEntryData): xdr.Hash | null {
  if (data.type !== "contractData") {
    return null;
  }
  const value = data.contractData.val;
  if (value.type !== "scvContractInstance") {
    return null;
  }
  const executable = value.instance.executable;
  return executable.type === "contractExecutableWasm" ? executable.wasmHash : null;
}
