import {
  Keypair,
  Operation,
  rpc,
  TransactionBuilder,
  type Transaction,
  type xdr,
} from "@stellar/stellar-sdk";
import {
  basicNodeSigner,
  type AssembledTransaction,
  type MethodOptions,
} from "@stellar/stellar-sdk/contract";
import { auction, claimToken, locker, oracleGuard, rateFeed, timelock } from "@usance/sdk";

import type { CalendarView } from "../domain/calendar.js";
import type {
  AuctionView,
  OrderStatus,
  OrderView,
  SaleView,
  SeriesView,
} from "../domain/market.js";
import { isUrgent, type Job } from "../domain/plan.js";
import type { Roles } from "../domain/rent.js";
import type { ChainReader, Ledger } from "../ports/chain.js";
import type { Outcome, Submitter } from "../ports/submitter.js";
import { deliver, type Network, type Seen, type Sent } from "./deliver.js";
import { errorName, type ErrorTable } from "./errors.js";

export interface Contracts {
  auction: string;
  locker: string;
  rateFeed: string;
  oracleGuard: string;
  timelock: string;
}

export interface Connection {
  rpcUrl: string;
  passphrase: string;
}

export interface Fees {
  floor: number;
  ceiling: number;
}

interface Answer<T> {
  isOk(): boolean;
  unwrap(): T;
}

interface Simulated<T> {
  simulation?: rpc.Api.SimulateTransactionResponse;
  result: Answer<T>;
}

const TIMEOUT_SECONDS = 30;

const TABLES: Record<Job["kind"], ErrorTable> = {
  clear: auction.Error,
  settle: auction.Error,
  refund: auction.Error,
  record: rateFeed.Error,
  startLiquidation: locker.Error,
  restartLiquidation: locker.Error,
  writeOff: locker.Error,
  openScheduled: auction.Error,
};

function server(connection: Connection): rpc.Server {
  return new rpc.Server(connection.rpcUrl, {
    allowHttp: new URL(connection.rpcUrl).protocol === "http:",
  });
}

function options(connection: Connection, contractId: string, keypair?: Keypair) {
  const base = {
    contractId,
    networkPassphrase: connection.passphrase,
    rpcUrl: connection.rpcUrl,
    allowHttp: new URL(connection.rpcUrl).protocol === "http:",
  };
  if (keypair === undefined) {
    return base;
  }
  return {
    ...base,
    publicKey: keypair.publicKey(),
    ...basicNodeSigner(keypair, connection.passphrase),
  };
}

function refusal(
  call: { simulation?: rpc.Api.SimulateTransactionResponse },
  table: ErrorTable
): string | null {
  const simulation = call.simulation;
  if (simulation === undefined || !rpc.Api.isSimulationError(simulation)) {
    return null;
  }
  return errorName(simulation.error, table);
}

function found<T>(call: Simulated<T>, table: ErrorTable, missing: string): T | null {
  const reason = refusal(call, table);
  if (reason === missing) {
    return null;
  }
  if (reason !== null) {
    throw new Error(`unexpected contract error ${reason}`);
  }
  return call.result.unwrap();
}

export class RpcChainReader implements ChainReader {
  readonly #connection: Connection;
  readonly #server: rpc.Server;
  readonly #operator: string;
  readonly #auction: auction.Client;
  readonly #locker: locker.Client;

  constructor(connection: Connection, contracts: Contracts, operator: string) {
    this.#connection = connection;
    this.#server = server(connection);
    this.#operator = operator;
    this.#auction = new auction.Client(options(connection, contracts.auction));
    this.#locker = new locker.Client(options(connection, contracts.locker));
  }

  async latest(): Promise<Ledger> {
    const ledger = await this.#server.getLatestLedger();
    return { sequence: ledger.sequence, closeTime: BigInt(ledger.closeTime) };
  }

  async auction(id: number): Promise<AuctionView | null> {
    const read = found(
      await this.#auction.auction({ auction_id: id }),
      auction.Error,
      "AuctionNotFound"
    );
    if (read === null) {
      return null;
    }
    const status = read.status.tag;
    const result =
      status === "Cleared" ? (await this.#auction.result({ auction_id: id })).result : null;
    return {
      id,
      status,
      revealEnd: read.config.reveal_end,
      nextOrderId: read.next_order_id,
      matched: result?.matched ?? 0n,
      purchase: read.config.purchase_token,
      collateral: read.config.collateral_token,
      termDays: read.config.term_days,
    };
  }

  async calendar(id: number): Promise<CalendarView | null> {
    const read = found(
      await this.#auction.schedule({ schedule_id: id }),
      auction.Error,
      "ScheduleNotFound"
    );
    if (read === null) {
      return null;
    }
    const { schedule } = read;
    return {
      id,
      purchase: schedule.purchase_token,
      collateral: schedule.collateral_token,
      termDays: schedule.term_days,
      firstCommitStart: schedule.first.commit_start,
      every: schedule.every,
      openAhead: schedule.open_ahead,
      slots: schedule.slots,
      ended: read.ended,
    };
  }

  async order(auctionId: number, orderId: number): Promise<OrderView> {
    const read = found(
      await this.#auction.order({ auction_id: auctionId, order_id: orderId }),
      auction.Error,
      "OrderNotFound"
    );
    if (read === null) {
      throw new Error(`order ${auctionId}/${orderId} is missing`);
    }
    const status: OrderStatus = read.status.tag;
    return { id: orderId, side: read.side.tag, status, owner: read.owner };
  }

  async series(id: number): Promise<SeriesView | null> {
    const read = found(
      await this.#locker.series({ series_id: id }),
      locker.Error,
      "SeriesNotFound"
    );
    if (read === null) {
      return null;
    }
    return {
      id,
      claimToken: read.claim_token,
      nextSaleId: read.next_sale_id,
      openSales: read.open_sales,
    };
  }

  async hasObligation(seriesId: number, borrower: string): Promise<boolean> {
    const call = await this.#locker.obligation({ series_id: seriesId, borrower });
    return found(call, locker.Error, "ObligationNotFound") !== null;
  }

  async sale(seriesId: number, saleId: number): Promise<SaleView | null> {
    const call = await this.#locker.sale_price({ series_id: seriesId, sale_id: saleId });
    const read = found(call, locker.Error, "SaleNotFound");
    return read === null ? null : { id: saleId, needsRestart: read.needs_restart };
  }

  async balance(): Promise<bigint> {
    const entry = await this.#server.getAccountEntry(this.#operator);
    return entry.balance;
  }

  async roles(contract: string): Promise<Roles[]> {
    const client = new auction.Client(options(this.#connection, contract));
    const roles: Roles[] = [];
    for (const role of (await client.get_existing_roles()).result) {
      const count = (await client.get_role_member_count({ role })).result;
      const accounts: string[] = [];
      for (let index = 0; index < count; index += 1) {
        accounts.push((await client.get_role_member({ role, index })).result);
      }
      roles.push({ owner: contract, role, accounts });
    }
    return roles;
  }

  async claimSupply(token: string): Promise<bigint> {
    const client = new claimToken.Client(options(this.#connection, token));
    return (await client.total_supply()).result;
  }
}

export class RpcNetwork implements Network {
  readonly #server: rpc.Server;
  readonly #pauseMs: number;

  constructor(connection: Connection, pauseMs: number) {
    this.#server = server(connection);
    this.#pauseMs = pauseMs;
  }

  async send(transaction: Transaction): Promise<Sent> {
    const sent = await this.#server.sendTransaction(transaction);
    if (sent.status === "ERROR") {
      return { status: "ERROR", reason: resultName(sent.errorResult) };
    }
    return { status: sent.status };
  }

  async look(hash: string): Promise<Seen> {
    const seen = await this.#server.getTransaction(hash);
    switch (seen.status) {
      case rpc.Api.GetTransactionStatus.SUCCESS:
        return { status: "SUCCESS", ledger: seen.ledger };
      case rpc.Api.GetTransactionStatus.FAILED:
        return { status: "FAILED", ledger: seen.ledger, reason: resultName(seen.resultXdr) };
      case rpc.Api.GetTransactionStatus.NOT_FOUND:
        return { status: "NOT_FOUND", latestCloseTime: BigInt(seen.latestLedgerCloseTime) };
    }
  }

  async pause(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, this.#pauseMs));
  }
}

function resultName(result: xdr.TransactionResult | undefined): string {
  if (result === undefined) {
    return "unknown";
  }
  const inner = result.result;
  if (inner.type !== "txFailed") {
    return inner.type;
  }
  const codes = inner.results.map((op) => (op.type === "opInner" ? op.tr.value.type : op.type));
  return `txFailed ${codes.join(",")}`;
}

const FEE_OVERFLOW = /exceeds the maximum uint32 value \(\d+\)\. Got (\d+)/;

export function feeOverflow(error: unknown): Outcome | null {
  const got = error instanceof Error ? FEE_OVERFLOW.exec(error.message)?.[1] : undefined;
  if (got === undefined) {
    return null;
  }
  return {
    kind: "refused",
    reason: `the fee is more than one transaction can carry (${got} stroops)`,
  };
}

export class RpcSubmitter implements Submitter {
  readonly #connection: Connection;
  readonly #server: rpc.Server;
  readonly #network: Network;
  readonly #keypair: Keypair;
  readonly #fees: Fees;
  readonly #auction: auction.Client;
  readonly #locker: locker.Client;
  readonly #rateFeed: rateFeed.Client;

  constructor(
    connection: Connection,
    contracts: Contracts,
    keypair: Keypair,
    fees: Fees,
    network: Network
  ) {
    this.#connection = connection;
    this.#server = server(connection);
    this.#network = network;
    this.#keypair = keypair;
    this.#fees = fees;
    this.#auction = new auction.Client(options(connection, contracts.auction, keypair));
    this.#locker = new locker.Client(options(connection, contracts.locker, keypair));
    this.#rateFeed = new rateFeed.Client(options(connection, contracts.rateFeed, keypair));
  }

  async attempt(job: Job): Promise<Outcome> {
    const fee = await this.#inclusionFee(isUrgent(job));
    let call = await this.#simulated(job, fee);
    if ("kind" in call) {
      return call;
    }
    if (call.simulation !== undefined && rpc.Api.isSimulationRestore(call.simulation)) {
      const restored = await this.#restore(call.simulation.restorePreamble, fee);
      if (restored.kind !== "landed") {
        return restored;
      }
      call = await this.#simulated(job, fee);
      if ("kind" in call) {
        return call;
      }
    }
    const reason = refusal(call, TABLES[job.kind]);
    if (reason !== null) {
      return { kind: "refused", reason };
    }
    if (call.simulation === undefined || !rpc.Api.isSimulationSuccess(call.simulation)) {
      return { kind: "refused", reason: "the simulation gave no result" };
    }
    await call.sign();
    const signed = call.signed;
    if (signed === undefined) {
      throw new Error("the transaction was not signed");
    }
    const total = Number(signed.fee);
    if (total > this.#fees.ceiling) {
      return { kind: "refused", reason: `fee ${total} is above the ceiling ${this.#fees.ceiling}` };
    }
    return deliver(this.#network, signed);
  }

  async #simulated(
    job: Job,
    fee: number
  ): Promise<AssembledTransaction<Answer<unknown>> | Outcome> {
    try {
      return await this.#call(job, { fee: String(fee), timeoutInSeconds: TIMEOUT_SECONDS });
    } catch (error) {
      const refused = feeOverflow(error);
      if (refused === null) {
        throw error;
      }
      return refused;
    }
  }

  async #inclusionFee(urgent: boolean): Promise<number> {
    const stats = await this.#server.getFeeStats();
    const market = Number(urgent ? stats.sorobanInclusionFee.p90 : stats.sorobanInclusionFee.p70);
    return Math.max(this.#fees.floor, market);
  }

  async #restore(
    preamble: { transactionData: { build(): xdr.SorobanTransactionData }; minResourceFee: string },
    fee: number
  ): Promise<Outcome> {
    const account = await this.#server.getAccount(this.#keypair.publicKey());
    const total = fee + Number(preamble.minResourceFee);
    if (total > this.#fees.ceiling) {
      return {
        kind: "refused",
        reason: `restore fee ${total} is above the ceiling ${this.#fees.ceiling}`,
      };
    }
    const transaction = new TransactionBuilder(account, {
      fee: String(total),
      networkPassphrase: this.#connection.passphrase,
    })
      .setSorobanData(preamble.transactionData.build())
      .addOperation(Operation.restoreFootprint({}))
      .setTimeout(TIMEOUT_SECONDS)
      .build();
    transaction.sign(this.#keypair);
    return deliver(this.#network, transaction);
  }

  #call(job: Job, method: MethodOptions): Promise<AssembledTransaction<Answer<unknown>>> {
    const operator = this.#keypair.publicKey();
    switch (job.kind) {
      case "clear":
        return this.#auction.clear({ auction_id: job.auctionId }, method);
      case "settle":
        return this.#auction.settle({ auction_id: job.auctionId, order_id: job.orderId }, method);
      case "refund":
        return this.#auction.refund({ auction_id: job.auctionId, order_id: job.orderId }, method);
      case "record":
        return this.#rateFeed.record({ auction_id: job.auctionId }, method);
      case "startLiquidation":
        return this.#locker.start_liquidation(
          { series_id: job.seriesId, borrower: job.borrower, starter: operator },
          method
        );
      case "restartLiquidation":
        return this.#locker.restart_liquidation(
          { series_id: job.seriesId, sale_id: job.saleId },
          method
        );
      case "writeOff":
        return this.#locker.write_off({ series_id: job.seriesId, sale_id: job.saleId }, method);
      case "openScheduled":
        return this.#auction.open_scheduled(
          { schedule_id: job.scheduleId, slot: job.slot },
          method
        );
    }
  }
}

export async function holdsNoRole(
  connection: Connection,
  contracts: Contracts,
  account: string
): Promise<string[]> {
  const clients = {
    auction: new auction.Client(options(connection, contracts.auction)),
    locker: new locker.Client(options(connection, contracts.locker)),
    oracleGuard: new oracleGuard.Client(options(connection, contracts.oracleGuard)),
    timelock: new timelock.Client(options(connection, contracts.timelock)),
  };
  const held: string[] = [];
  for (const [name, client] of Object.entries(clients)) {
    if ((await client.get_admin()).result === account) {
      held.push(`${name} admin`);
    }
    for (const role of (await client.get_existing_roles()).result) {
      if ((await client.has_role({ account, role })).result !== null) {
        held.push(`${name} ${role}`);
      }
    }
  }
  return held;
}
