import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  Asset,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  contract,
  rpc,
  type xdr,
} from "@stellar/stellar-sdk";
import {
  auction,
  claimToken,
  commitment,
  type AuctionKey,
  lendVault,
  locker,
  newSalt,
  oracleGuard,
  rateFeed,
  sealRate,
} from "@usance/sdk";
import pg from "pg";

import { decoder } from "../dist/adapters/decode.js";
import { PostgresArchive } from "../dist/adapters/postgres/store.js";
import { RpcSource } from "../dist/adapters/rpc.js";
import { Indexer } from "../dist/indexer.js";

const PASSPHRASE = "Test SDF Network ; September 2015";
const RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON = "https://horizon-testnet.stellar.org";
const KEYS = process.env.USANCE_KEYS ?? join(homedir(), ".config/usance/testnet");
const STATE = join(KEYS, "e2e", "state.json");

const USDC = new Asset("USDC", "GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56");
const BLEND_FAUCET = "https://ewqw4hx7oa.execute-api.us-east-1.amazonaws.com/getAssets";
const COLLATERAL_ISSUER = Keypair.fromSecret(
  execFileSync("stellar", ["keys", "secret", "usance-tusdm1-issuer"], { encoding: "utf8" }).trim()
);
const COLLATERAL = new Asset("tUSDM1", COLLATERAL_ISSUER.publicKey());
const UNIT = 10_000_000n;
const MINUTE = 60;
const ROLES = [
  "lender1",
  "lender2",
  "lender3",
  "borrower1",
  "borrower2",
  "holder",
  "keeper",
  "buyer",
  "saver",
] as const;
type Role = (typeof ROLES)[number];

interface Order {
  auction: "A" | "B" | "C";
  owner: Role;
  side: "Offer" | "Bid";
  amount: string;
  collateral: string;
  tick: number;
  salt: string;
  sealed?: boolean;
}

interface State {
  secrets: Record<Role, string>;
  startLedger: number;
  schedule?: { commitStart: number; commitEnd: number; revealEnd: number; windowEnd: number };
  auctions?: Record<"A" | "B" | "C", number>;
  keys?: Record<"A" | "B" | "C", AuctionKey>;
  creation?: { from: number; executed: string[] };
  orders: Record<string, Order>;
  sale?: number;
  keeperPid?: number;
  apiPid?: number;
  vaultCommitted?: boolean;
  steps: Record<string, string>;
}

const server = new rpc.Server(RPC_URL);
const deployed = Object.fromEntries(
  readFileSync(join(KEYS, "contracts.env"), "utf8")
    .split("\n")
    .filter((line) => line.includes("="))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)])
);
function contractOf(name: string): string {
  const id = deployed[name];
  if (id === undefined) throw new Error(`${name} is missing from contracts.env`);
  return id;
}
const AUCTION = contractOf("AUCTION");
const LOCKER = contractOf("LOCKER");
const RATE_FEED = contractOf("RATE_FEED");
const ORACLE_GUARD = contractOf("ORACLE_GUARD");
const TIMELOCK = contractOf("TIMELOCK");
const LEND_VAULT = contractOf("LEND_VAULT");
const DATABASE =
  process.env.USANCE_E2E_DATABASE_URL ??
  `postgres://localhost:5432/usance_testnet_e2e_${AUCTION.slice(0, 10).toLowerCase()}`;
const API_PORT = 8_093;
const KEEPER_HEALTH_PORT = 8_092;
const API_LOG = join(KEYS, "e2e", "api.log");
const API_DIR = join(import.meta.dirname, "../../api");

const KEEPER_DIR = join(import.meta.dirname, "../../keeper");
const KEEPER_LOG = join(KEYS, "e2e", "keeper.log");
const KEEPER_SECRET = join(KEYS, "e2e", "keeper.secret");

const log = (message: string) =>
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

function load(): State | undefined {
  return existsSync(STATE) ? (JSON.parse(readFileSync(STATE, "utf8")) as State) : undefined;
}

function save(state: State) {
  mkdirSync(join(KEYS, "e2e"), { recursive: true, mode: 0o700 });
  writeFileSync(STATE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function keypair(state: State, role: Role): Keypair {
  return Keypair.fromSecret(state.secrets[role]);
}

function options(state: State, role: Role, contractId: string) {
  const signer = keypair(state, role);
  return {
    contractId,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: signer.publicKey(),
    ...contract.basicNodeSigner(signer, PASSPHRASE),
  };
}

const as = (state: State, role: Role) => ({
  auction: new auction.Client(options(state, role, AUCTION)),
  locker: new locker.Client(options(state, role, LOCKER)),
  rateFeed: new rateFeed.Client(options(state, role, RATE_FEED)),
  claims: (token: string) => new claimToken.Client(options(state, role, token)),
});

interface Sendable<T> {
  result: T;
  signAndSend(): Promise<{
    result: T;
    sendTransactionResponse?: { hash: string };
    getTransactionResponse?: { status: string };
  }>;
}

const ATTEMPTS = 3;

async function land<T>(
  name: string,
  run: () => Promise<Sendable<T>>,
  onSimulated: (result: T) => void = () => undefined
): Promise<{ hash: string; result: T }> {
  for (let attempt = 1; ; attempt += 1) {
    const tx = await run();
    onSimulated(tx.result);
    const sent = await tx.signAndSend();
    const hash = sent.sendTransactionResponse?.hash;
    if (hash === undefined) throw new Error(`${name} was not sent`);
    if (sent.getTransactionResponse?.status === "SUCCESS") return { hash, result: sent.result };
    if (attempt === ATTEMPTS) throw new Error(`${name} failed on chain ${ATTEMPTS} times: ${hash}`);
    log(`${name} failed on chain (${hash}); simulating it again`);
  }
}

async function step<T>(state: State, name: string, run: () => Promise<Sendable<T>>) {
  if (state.steps[name] !== undefined) return;
  const { hash } = await land(name, run);
  state.steps[name] = hash;
  save(state);
  log(`${name}: ${hash}`);
}

function ok<T>(result: { isOk(): boolean; unwrap(): T }): T {
  if (!result.isOk()) throw new Error("the contract returned an error");
  return result.unwrap();
}

async function now(): Promise<number> {
  const latest = await server.getLatestLedger();
  const ledger = await server.getLedgers({
    startLedger: latest.sequence,
    pagination: { limit: 1 },
  });
  const closed = ledger.ledgers[0]?.ledgerCloseTime;
  if (closed === undefined) throw new Error("no ledger close time");
  return Number(closed);
}

async function until(timestamp: number, what: string) {
  for (;;) {
    const current = await now();
    if (current >= timestamp) return;
    log(`waiting ${Math.ceil((timestamp - current) / 60)} min for ${what}`);
    await sleep(Math.min(timestamp - current, 300) * 1000);
  }
}

async function classic(signer: Keypair, operations: xdr.Operation[]): Promise<string> {
  const account = await server.getAccount(signer.publicKey());
  const builder = new TransactionBuilder(account, {
    fee: (BigInt(BASE_FEE) * 10n).toString(),
    networkPassphrase: PASSPHRASE,
  });
  for (const operation of operations) builder.addOperation(operation);
  const tx = builder.setTimeout(120).build();
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error(`classic transaction refused: ${sent.hash}`);
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== "SUCCESS") throw new Error(`classic transaction failed: ${sent.hash}`);
  return sent.hash;
}

async function held(account: string): Promise<{ USDC: bigint; tUSDM1: bigint }> {
  const response = await fetch(`${HORIZON}/accounts/${account}`);
  if (!response.ok) throw new Error(`Horizon refused ${account}: ${response.status}`);
  const body: unknown = await response.json();
  const balances: unknown =
    typeof body === "object" && body !== null ? Reflect.get(body, "balances") : [];
  const whole = { USDC: 0n, tUSDM1: 0n };
  if (!Array.isArray(balances)) return whole;
  for (const line of balances) {
    const code: unknown = Reflect.get(line, "asset_code");
    const amount: unknown = Reflect.get(line, "balance");
    if ((code === "USDC" || code === "tUSDM1") && typeof amount === "string") {
      whole[code] = BigInt(amount.split(".")[0] ?? "0");
    }
  }
  return whole;
}

async function guardPrice(state: State): Promise<bigint> {
  const guard = new oracleGuard.Client(options(state, "buyer", ORACLE_GUARD));
  const tx = await guard.price({
    base: COLLATERAL.contractId(PASSPHRASE),
    quote: USDC.contractId(PASSPHRASE),
  });
  return ok(tx.result).value;
}

function startLedger(latest: number): number {
  const asked = process.env.USANCE_E2E_START_LEDGER;
  if (asked === undefined) return latest;
  const ledger = Number(asked);
  if (!Number.isSafeInteger(ledger) || ledger < 1 || ledger > latest) {
    throw new Error(`USANCE_E2E_START_LEDGER must be a ledger between 1 and ${latest}`);
  }
  return ledger;
}

async function setup(): Promise<State> {
  const existing = load();
  if (existing !== undefined) return existing;
  const latest = await server.getLatestLedger();
  const state: State = {
    secrets: Object.fromEntries(ROLES.map((role) => [role, Keypair.random().secret()])) as Record<
      Role,
      string
    >,
    startLedger: startLedger(latest.sequence),
    orders: {},
    steps: {},
  };
  save(state);
  log(`new accounts; indexing from ledger ${state.startLedger}`);
  return state;
}

async function friendbot(state: State) {
  for (const role of ROLES) {
    if (state.steps[`friendbot ${role}`] !== undefined) continue;
    const response = await fetch(
      `https://friendbot.stellar.org?addr=${keypair(state, role).publicKey()}`
    );
    if (!response.ok) throw new Error(`friendbot refused ${role}`);
    state.steps[`friendbot ${role}`] = "funded";
    save(state);
  }
}

async function faucet(signer: Keypair): Promise<string> {
  const response = await fetch(`${BLEND_FAUCET}?userId=${signer.publicKey()}`);
  if (!response.ok) throw new Error(`the Blend faucet answered ${response.status}`);
  const tx = TransactionBuilder.fromXDR(await response.text(), PASSPHRASE);
  if (!("operations" in tx)) throw new Error("the Blend faucet sent a fee-bump transaction");
  const pays = tx.operations.some(
    (op) => op.type === "payment" && op.asset.equals(USDC) && op.destination === signer.publicKey()
  );
  if (!pays) throw new Error("the Blend faucet transaction does not pay this account USDC");
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error(`the faucet transaction was refused: ${sent.hash}`);
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== "SUCCESS") throw new Error(`the faucet transaction failed: ${sent.hash}`);
  return sent.hash;
}

async function fund(state: State) {
  for (const role of ROLES) {
    const signer = keypair(state, role);
    if (state.steps[`fund ${role}`] !== undefined) continue;
    const needsUsdc = role !== "holder" && role !== "keeper";
    if (needsUsdc && (await held(signer.publicKey())).USDC < 5n) {
      state.steps[`faucet ${role}`] = await faucet(signer);
      save(state);
    }
    const collateralWanted = { borrower1: 40n, borrower2: 32n }[role as "borrower1"] ?? 0n;
    const collateral =
      collateralWanted > (await held(signer.publicKey())).tUSDM1 ? collateralWanted : 0n;
    const operations = [Operation.changeTrust({ asset: COLLATERAL })];
    if (!needsUsdc) operations.push(Operation.changeTrust({ asset: USDC }));
    state.steps[`fund ${role}`] = await classic(signer, operations);
    if (collateral > 0n) {
      state.steps[`issue ${role}`] = await classic(COLLATERAL_ISSUER, [
        Operation.payment({
          destination: signer.publicKey(),
          asset: COLLATERAL,
          amount: collateral.toString(),
        }),
      ]);
    }
    save(state);
    log(`funded ${role}: ${state.steps[`fund ${role}`]}`);
  }
}

function auctionArgs(commitStart: number, minFunding: bigint): string[] {
  const terms = {
    purchase_token: USDC.contractId(PASSPHRASE),
    collateral_token: COLLATERAL.contractId(PASSPHRASE),
    term_days: 1,
    rate_cap_ticks: 5_000,
    min_funding: minFunding.toString(),
    min_order: (UNIT / 2n).toString(),
    bond_bps: 50,
    initial_margin_bps: 12_000,
    maintenance_margin_bps: 11_000,
    servicing_fee_bps: 30,
    repurchase_window: 30 * MINUTE,
    liquidation: {
      buf_bps: 12_000,
      cut_bps: 9_900,
      step: 60,
      tail: 3_600,
      cusp_bps: 6_000,
      penalty_bps: 500,
      starter_share_bps: 2_000,
      dust: "100000",
      cap: (1_000n * UNIT).toString(),
    },
  };
  const window = {
    commit_start: commitStart,
    commit_end: commitStart + 20 * MINUTE,
    reveal_end: commitStart + 40 * MINUTE,
  };
  return [JSON.stringify(terms), JSON.stringify(window)];
}

function timelocked(script: string, args: string[]): string[] {
  const output = execFileSync(join("scripts/testnet", script), args, {
    cwd: join(import.meta.dirname, "../../.."),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  return output
    .trim()
    .split("\n")
    .flatMap((line) => {
      const [kind, hash] = line.split(" ");
      return kind === "executed" && hash !== undefined ? [hash] : [];
    });
}

let keeperPid: number | undefined;

async function waitFor(what: string, deadline: number, done: () => Promise<boolean>) {
  log(`waiting for ${what}`);
  while (!(await done())) {
    if (keeperPid !== undefined && !alive(keeperPid)) {
      throw new Error(`the keeper stopped while waiting for ${what}; see ${KEEPER_LOG}`);
    }
    if ((await now()) > deadline) {
      throw new Error(`gave up waiting for ${what}`);
    }
    await sleep(15_000);
  }
}

async function createAuctions(state: State) {
  if (state.auctions !== undefined) return;
  if (state.creation === undefined) {
    const commitStart = (await now()) + 40 * MINUTE;
    state.creation = { from: (await server.getLatestLedger()).sequence, executed: [] };
    save(state);
    const [terms, window] = auctionArgs(commitStart, UNIT);
    if (terms === undefined || window === undefined) throw new Error("no auction arguments");
    const schedule = JSON.stringify({
      purchase_token: USDC.contractId(PASSPHRASE),
      collateral_token: COLLATERAL.contractId(PASSPHRASE),
      term_days: 1,
      first: JSON.parse(window),
      every: 2 * MINUTE,
      open_ahead: 2 * MINUTE,
      slots: 2,
    });
    state.creation.executed.push(...timelocked("add-calendar.sh", [terms, schedule]));
    save(state);
    state.creation.executed.push(
      ...timelocked("create-auction.sh", auctionArgs(commitStart, 100n * UNIT))
    );
    save(state);
  }
  const { from, executed } = state.creation;
  const [marketTx, scheduleTx, createTx] = executed;
  if (marketTx === undefined || scheduleTx === undefined || createTx === undefined) {
    throw new Error("the timelock scripts did not report three executions; check the log");
  }
  const decode = decoder({ passphrase: PASSPHRASE, rpcUrl: RPC_URL });
  const latest = (await server.getLatestLedger()).sequence;
  const events = await new RpcSource(RPC_URL).events(from, latest + 1, [AUCTION]);
  const emitted = (hash: string, name: string) => {
    for (const event of events.filter((candidate) => candidate.txHash === hash)) {
      const decoded = decode("auction", event);
      if (decoded?.source === "auction" && decoded.event.name === name) return decoded.event;
    }
    throw new Error(`no ${name} event in transaction ${hash}`);
  };
  const added = emitted(scheduleTx, "ScheduleAdded");
  const created = emitted(createTx, "AuctionCreated");
  if (added.name !== "ScheduleAdded" || created.name !== "AuctionCreated") {
    throw new Error("unexpected events");
  }
  const scheduleId = added.data.schedule_id;
  const reader = new auction.Client({
    contractId: AUCTION,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
  });
  const opened = async (slot: number) =>
    (await reader.opened({ schedule_id: scheduleId, slot })).result ?? null;
  const lastSlotStart = Number(added.data.schedule.first.commit_start) + 2 * MINUTE;
  await waitFor("the keeper to open both calendar slots", lastSlotStart, async () => {
    return (await opened(0)) !== null && (await opened(1)) !== null;
  });
  const a = await opened(0);
  const b = await opened(1);
  if (a === null || b === null) throw new Error("the calendar slots are not open");
  const bConfig = ok((await reader.auction({ auction_id: b })).result).config;
  state.auctions = { A: a, B: b, C: created.data.auction_id };
  state.keys = {
    A: { scheduleId, slot: 0 },
    B: { scheduleId, slot: 1 },
    C: { auctionId: created.data.auction_id },
  };
  state.schedule = {
    commitStart: Number(bConfig.commit_start),
    commitEnd: Number(bConfig.commit_end),
    revealEnd: Number(bConfig.reveal_end),
    windowEnd:
      Number(bConfig.reveal_end) + bConfig.term_days * 86_400 + Number(bConfig.repurchase_window),
  };
  state.steps["set market"] = marketTx;
  state.steps["add calendar"] = scheduleTx;
  state.steps["create auction C"] = createTx;
  recordKeeper(state);
  save(state);
  log(
    `the keeper opened A ${a} and B ${b} from calendar ${scheduleId}; C is ${created.data.auction_id}`
  );
}

function keeperSent(): Map<string, string> {
  const sent = new Map<string, string>();
  if (!existsSync(KEEPER_LOG)) return sent;
  for (const line of readFileSync(KEEPER_LOG, "utf8").split("\n")) {
    if (!line.startsWith("{")) continue;
    const entry: unknown = JSON.parse(line);
    if (typeof entry !== "object" || entry === null) continue;
    const msg: unknown = Reflect.get(entry, "msg");
    const job: unknown = Reflect.get(entry, "job");
    const hash: unknown = Reflect.get(entry, "hash");
    if (msg === "sent" && typeof job === "string" && typeof hash === "string") sent.set(job, hash);
  }
  return sent;
}

function recordKeeper(state: State) {
  for (const [job, hash] of keeperSent()) state.steps[`keeper ${job}`] = hash;
  save(state);
}

function alive(pid: number | undefined): boolean {
  if (pid === undefined) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && Reflect.get(error, "code") === "EPERM";
  }
}

function startKeeper(state: State) {
  if (alive(state.keeperPid)) {
    keeperPid = state.keeperPid;
    return;
  }
  writeFileSync(KEEPER_SECRET, `${state.secrets.keeper}\n`, { mode: 0o600 });
  const out = openSync(KEEPER_LOG, "a");
  const child = spawn("node", ["dist/main.js"], {
    cwd: KEEPER_DIR,
    detached: true,
    stdio: ["ignore", out, out],
    env: {
      ...process.env,
      USANCE_NETWORK_PASSPHRASE: PASSPHRASE,
      USANCE_RPC_URL: RPC_URL,
      USANCE_AUCTION: AUCTION,
      USANCE_LOCKER: LOCKER,
      USANCE_RATE_FEED: RATE_FEED,
      USANCE_ORACLE_GUARD: ORACLE_GUARD,
      USANCE_TIMELOCK: TIMELOCK,
      USANCE_LEND_VAULT: LEND_VAULT,
      USANCE_API_URL: `http://127.0.0.1:${API_PORT}`,
      USANCE_KEEPER_SECRET_FILE: KEEPER_SECRET,
      USANCE_HEALTH_PORT: String(KEEPER_HEALTH_PORT),
      USANCE_KEEPER_RENT_CEILING: "10000000",
      USANCE_KEEPER_FEE_CEILING: "4200000000",
    },
  });
  child.unref();
  if (child.pid === undefined) throw new Error("the keeper did not start");
  state.keeperPid = child.pid;
  keeperPid = child.pid;
  save(state);
  log(`keeper started as process ${child.pid}, logging to ${KEEPER_LOG}`);
}

function plan(state: State) {
  if (Object.keys(state.orders).length > 0) return;
  const order = (
    auctionName: "A" | "B" | "C",
    owner: Role,
    side: "Offer" | "Bid",
    amount: bigint,
    collateral: bigint,
    tick: number
  ): Order => ({
    auction: auctionName,
    owner,
    side,
    amount: amount.toString(),
    collateral: collateral.toString(),
    tick,
    salt: Buffer.from(newSalt()).toString("hex"),
  });
  state.orders = {
    lent: order("A", "lender1", "Offer", UNIT, 0n, 400),
    dear: { ...order("A", "lender2", "Offer", (UNIT * 6n) / 10n, 0n, 450), sealed: true },
    withdrawn: order("A", "lender3", "Offer", UNIT / 2n, 0n, 350),
    silent: order("A", "lender3", "Offer", UNIT / 2n, 0n, 300),
    borrowed: order("A", "borrower1", "Bid", UNIT, 30n * UNIT, 450),
    risky: order("B", "borrower2", "Bid", UNIT, 30n * UNIT, 400),
    riskLent: order("B", "lender2", "Offer", UNIT, 0n, 400),
    lonely: order("C", "lender1", "Offer", UNIT / 2n, 0n, 400),
  };
  save(state);
}

function sealed(state: State, order: Order): Buffer {
  const keys = state.keys;
  if (keys === undefined) throw new Error("no auctions yet");
  return Buffer.from(
    commitment({
      networkPassphrase: PASSPHRASE,
      auction: AUCTION,
      key: keys[order.auction],
      owner: keypair(state, order.owner).publicKey(),
      side: order.side,
      rateTick: order.tick,
      salt: Buffer.from(order.salt, "hex"),
    })
  );
}

async function commitEndOf(state: State, name: "A" | "B" | "C"): Promise<bigint> {
  const read = await as(state, "holder").auction.auction({ auction_id: auctionId(state, name) });
  return ok(read.result).config.commit_end;
}

async function sealedRate(state: State, order: Order): Promise<Buffer> {
  const commitEnd = await commitEndOf(state, order.auction);
  return Buffer.from(
    await sealRate({ rateTick: order.tick, salt: Buffer.from(order.salt, "hex"), commitEnd })
  );
}

function auctionId(state: State, name: "A" | "B" | "C"): number {
  if (state.auctions === undefined) throw new Error("no auctions yet");
  return state.auctions[name];
}

function vaultCommitment(state: State, order: Order): Buffer {
  const key = state.keys?.A;
  if (key === undefined) throw new Error("no auctions yet");
  return Buffer.from(
    commitment({
      networkPassphrase: PASSPHRASE,
      auction: AUCTION,
      key,
      owner: LEND_VAULT,
      side: order.side,
      rateTick: order.tick,
      salt: Buffer.from(order.salt, "hex"),
    })
  );
}

function orderKey(state: State, name: string): auction.OrderKey {
  const order = state.orders[name];
  if (order === undefined) throw new Error(`no order ${name}`);
  if (name === "saved") return { owner: LEND_VAULT, commitment: vaultCommitment(state, order) };
  return { owner: keypair(state, order.owner).publicKey(), commitment: sealed(state, order) };
}

async function commitAll(state: State) {
  for (const [name, order] of Object.entries(state.orders)) {
    if (name === "saved" || state.steps[`commit ${name}`] !== undefined) continue;
    const owner = keypair(state, order.owner).publicKey();
    const clients = as(state, order.owner);
    const onChain = (
      await clients.auction.order({
        auction_id: auctionId(state, order.auction),
        key: orderKey(state, name),
      })
    ).result;
    if (onChain.isOk()) {
      state.steps[`commit ${name}`] = "found on chain after a restart";
      save(state);
      continue;
    }
    const landed = await land(`commit ${name}`, async () =>
      order.side === "Offer"
        ? clients.auction.commit_offer({
            auction_id: auctionId(state, order.auction),
            lender: owner,
            amount: BigInt(order.amount),
            commitment: sealed(state, order),
            sealed: order.sealed === true ? await sealedRate(state, order) : null,
          })
        : clients.auction.commit_bid({
            auction_id: auctionId(state, order.auction),
            borrower: owner,
            amount: BigInt(order.amount),
            collateral: BigInt(order.collateral),
            commitment: sealed(state, order),
            sealed: null,
          })
    );
    const key = ok(landed.result);
    if (Buffer.from(key.commitment).compare(orderKey(state, name).commitment) !== 0) {
      throw new Error(`commit ${name} landed under a different key`);
    }
    state.steps[`commit ${name}`] = landed.hash;
    save(state);
    log(`commit ${name}: ${landed.hash}`);
  }
  await step(state, "cancel withdrawn", () =>
    as(state, "lender3").auction.cancel_commit({
      auction_id: auctionId(state, "A"),
      key: orderKey(state, "withdrawn"),
    })
  );
}

async function revealAll(state: State) {
  for (const [name, order] of Object.entries(state.orders)) {
    if (name === "withdrawn" || name === "silent" || order.sealed === true) continue;
    await step(state, `reveal ${name}`, () =>
      as(state, order.owner).auction.reveal({
        auction_id: auctionId(state, order.auction),
        key: orderKey(state, name),
        rate_tick: order.tick,
        salt: Buffer.from(order.salt, "hex"),
      })
    );
  }
}

function vaultAs(state: State, role: Role): lendVault.Client {
  return new lendVault.Client(options(state, role, LEND_VAULT));
}

async function vaultQueues(state: State) {
  const keys = state.keys;
  if (keys === undefined) throw new Error("no auctions yet");
  const key = keys.A;
  if (!("scheduleId" in key)) throw new Error("auction A is not a calendar slot");
  const saver = keypair(state, "saver").publicKey();
  const vault = vaultAs(state, "saver");
  await step(state, "saver deposits", () => vault.deposit({ lender: saver, amount: 3n * UNIT }));
  const salt = Buffer.from(newSalt());
  if (state.steps["saver queues"] === undefined) {
    state.orders.saved = {
      auction: "A",
      owner: "saver",
      side: "Offer",
      amount: (UNIT / 2n).toString(),
      collateral: "0",
      tick: 420,
      salt: salt.toString("hex"),
      sealed: true,
    };
    save(state);
  }
  const saved = state.orders.saved;
  if (saved === undefined) throw new Error("no saved order");
  const commitment_ = vaultCommitment(state, saved);
  await step(state, "saver queues", async () =>
    vault.queue_offer({
      lender: saver,
      schedule_id: key.scheduleId,
      slot: key.slot,
      amount: BigInt(saved.amount),
      commitment: commitment_,
      sealed: await sealedRate(state, saved),
    })
  );
}

async function keeperCommitsQueued(state: State) {
  const schedule = state.schedule;
  if (schedule === undefined) throw new Error("no schedule");
  const reader = as(state, "holder");
  await waitFor("the keeper to commit the saver's queued offer", schedule.commitEnd, async () => {
    const read = (
      await reader.auction.order({
        auction_id: auctionId(state, "A"),
        key: orderKey(state, "saved"),
      })
    ).result;
    if (!read.isOk()) return false;
    state.vaultCommitted = true;
    save(state);
    return true;
  });
  log("the keeper committed the saver's queued offer in auction A");
}

function startApi(state: State) {
  if (alive(state.apiPid)) return;
  const out = openSync(API_LOG, "a");
  const child = spawn("node", ["dist/main.js"], {
    cwd: API_DIR,
    detached: true,
    stdio: ["ignore", out, out],
    env: {
      ...process.env,
      DATABASE_URL: DATABASE,
      USANCE_API_PORT: String(API_PORT),
      USANCE_API_ORIGINS: "http://localhost:3000",
    },
  });
  child.unref();
  if (child.pid === undefined) throw new Error("the API did not start");
  state.apiPid = child.pid;
  save(state);
  log(`API started as process ${child.pid} on port ${API_PORT}, logging to ${API_LOG}`);
}

async function keeperSettles(state: State) {
  const reader = as(state, "holder");
  const status = async (name: "A" | "B" | "C") =>
    ok((await reader.auction.auction({ auction_id: auctionId(state, name) })).result).status.tag;
  const orderStatus = async (name: string) => {
    const order = state.orders[name];
    if (order === undefined) throw new Error(`no order ${name}`);
    const read = (
      await reader.auction.order({
        auction_id: auctionId(state, order.auction),
        key: orderKey(state, name),
      })
    ).result;
    return read.isOk() ? read.unwrap().status.tag : "missing";
  };
  const expected: Record<string, string> = {
    lent: "Settled",
    dear: "Settled",
    saved: "Settled",
    borrowed: "Settled",
    riskLent: "Settled",
    risky: "Settled",
    silent: "Refunded",
    lonely: "Refunded",
  };
  const schedule = state.schedule;
  if (schedule === undefined) throw new Error("no schedule");
  await waitFor(
    "the keeper to clear, record, settle and refund",
    schedule.revealEnd + 30 * MINUTE,
    async () => {
      if ((await status("A")) !== "Cleared" || (await status("B")) !== "Cleared") return false;
      if ((await status("C")) !== "Failed") return false;
      for (const [name, want] of Object.entries(expected)) {
        if ((await orderStatus(name)) !== want) return false;
      }
      const sent = keeperSent();
      const collected =
        (
          await vaultAs(state, "holder").position({
            auction_id: auctionId(state, "A"),
            commitment: orderKey(state, "saved").commitment,
          })
        ).result === undefined;
      return (
        collected &&
        sent.has(`record:${auctionId(state, "A")}`) &&
        sent.has(`record:${auctionId(state, "B")}`)
      );
    }
  );
  recordKeeper(state);
  log("the keeper cleared A, B and C, recorded A and B, settled five orders and refunded two");
}

async function vaultAfterTheWindow(state: State) {
  const saver = keypair(state, "saver").publicKey();
  const reader = vaultAs(state, "holder");
  const a = auctionId(state, "A");
  const schedule = state.schedule;
  if (schedule === undefined) throw new Error("no schedule");
  await waitFor(
    "the keeper to redeem the saver's matured claims",
    schedule.windowEnd + 30 * MINUTE,
    async () =>
      (await reader.claims({ lender: saver, series_id: a })).result === 0n &&
      [...keeperSent().keys()].includes(`redeemMatured:${a}:${saver}`)
  );
  recordKeeper(state);
  const shares = (await reader.account({ lender: saver })).result.b_tokens;
  const before = (await held(saver)).USDC;
  await step(state, "saver withdraws", () =>
    vaultAs(state, "saver").withdraw({ lender: saver, b_tokens: shares, to: saver })
  );
  const after = (await reader.account({ lender: saver })).result;
  if (after.b_tokens !== 0n || after.orders !== 0 || after.series !== 0 || after.queued !== 0) {
    throw new Error(
      `the saver's vault record is not empty: ${JSON.stringify(after, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v))}`
    );
  }
  log(
    `the saver withdrew everything; whole USDC before ${before}, after ${(await held(saver)).USDC}`
  );
}

async function duringTheLoan(state: State) {
  const a = auctionId(state, "A");
  const lender = as(state, "lender1");
  const token = ok((await lender.locker.series({ series_id: a })).result).claim_token;
  const face = (
    await lender.claims(token).balance({ account: keypair(state, "lender1").publicKey() })
  ).result;
  await step(state, "transfer claims", () =>
    lender.claims(token).transfer({
      from: keypair(state, "lender1").publicKey(),
      to: keypair(state, "holder").publicKey(),
      amount: face / 4n,
    })
  );
  const borrower = as(state, "borrower1");
  const me = keypair(state, "borrower1").publicKey();
  await step(state, "add collateral", () =>
    borrower.locker.add_collateral({ series_id: a, borrower: me, from: me, amount: 5n * UNIT })
  );
  await step(state, "withdraw collateral", () =>
    borrower.locker.withdraw_collateral({ series_id: a, borrower: me, amount: 2n * UNIT })
  );
  await step(state, "repay part", () =>
    borrower.locker.repay({ series_id: a, borrower: me, payer: me, amount: (UNIT * 4n) / 10n })
  );
  if (state.steps["repay rest"] === undefined) {
    const debt = ok((await borrower.locker.obligation({ series_id: a, borrower: me })).result).debt;
    await step(state, "repay rest", () =>
      borrower.locker.repay({ series_id: a, borrower: me, payer: me, amount: debt })
    );
  }
}

async function afterTheWindow(state: State) {
  const b = auctionId(state, "B");
  if (state.sale === undefined) {
    const schedule = state.schedule;
    if (schedule === undefined) throw new Error("no schedule");
    const series = async () =>
      ok((await as(state, "holder").locker.series({ series_id: b })).result);
    await waitFor(
      "the keeper to start the liquidation",
      schedule.windowEnd + 20 * MINUTE,
      async () => {
        return (await series()).next_sale_id > 0;
      }
    );
    state.sale = (await series()).next_sale_id - 1;
    recordKeeper(state);
    log(`the keeper started sale ${state.sale}`);
  }
  const sale = state.sale;
  await step(state, "take", () =>
    as(state, "buyer").locker.take({
      series_id: b,
      sale_id: sale,
      buyer: keypair(state, "buyer").publicKey(),
      max_amount: 1n << 120n,
      max_price: 1n << 120n,
    })
  );
  for (const [role, series] of [
    ["holder", "A"],
    ["lender1", "A"],
    ["lender2", "B"],
  ] as const) {
    if (state.steps[`redeem ${role}`] !== undefined) continue;
    const clients = as(state, role);
    const id = auctionId(state, series);
    const token = ok((await clients.locker.series({ series_id: id })).result).claim_token;
    const held = (
      await clients.claims(token).balance({ account: keypair(state, role).publicKey() })
    ).result;
    await step(state, `redeem ${role}`, () =>
      clients.locker.redeem({
        series_id: id,
        holder: keypair(state, role).publicKey(),
        amount: held,
      })
    );
  }
}

async function index(state: State) {
  const admin = new pg.Client({ connectionString: new URL("/postgres", DATABASE).toString() });
  await admin.connect();
  const name = new URL(DATABASE).pathname.slice(1);
  const exists = await admin.query("select 1 from pg_database where datname = $1", [name]);
  if (exists.rowCount === 0) await admin.query(`create database ${name}`);
  await admin.end();
  const archive = await PostgresArchive.connect(DATABASE);
  try {
    const indexer = await Indexer.open(
      new RpcSource(RPC_URL),
      archive,
      decoder({ passphrase: PASSPHRASE, rpcUrl: RPC_URL }),
      PASSPHRASE,
      {
        auction: AUCTION,
        locker: LOCKER,
        rateFeed: RATE_FEED,
        oracleGuard: ORACLE_GUARD,
        timelock: TIMELOCK,
        lendVault: LEND_VAULT,
      },
      state.startLedger
    );
    for (;;) {
      const stepped = await indexer.step();
      if (stepped.kind === "idle") break;
      if (stepped.undecoded.length > 0)
        throw new Error(`${stepped.undecoded.length} events did not decode`);
    }
    log(`indexer caught up to ledger ${indexer.position}`);
  } finally {
    await archive.close();
  }
}

async function verify(state: State) {
  const archive = await PostgresArchive.connect(DATABASE);
  const chain = as(state, "keeper");
  const problems: string[] = [];
  const same = (what: string, stored: unknown, onChain: unknown) => {
    const text = (value: unknown) =>
      JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
    if (text(stored) !== text(onChain))
      problems.push(`${what}: indexer ${text(stored)} chain ${text(onChain)}`);
  };
  let compared = 0;
  try {
    await archive.projection(async (stored) => {
      for (const name of ["A", "B", "C"] as const) {
        const id = auctionId(state, name);
        const live = ok((await chain.auction.auction({ auction_id: id })).result);
        const row = await stored.auction(id);
        same(`auction ${name} status`, row?.status, live.status.tag);
        same(`auction ${name} config`, row?.config, live.config);
        compared += 2;
        for (const [orderName, entry] of Object.entries(state.orders)) {
          if (entry.auction !== name) continue;
          const key = orderKey(state, orderName);
          const order = await stored.order(
            id,
            key.owner,
            Buffer.from(key.commitment).toString("hex")
          );
          const read = (await chain.auction.order({ auction_id: id, key })).result;
          if (!read.isOk()) {
            same(`order ${orderName} cancelled`, order?.status, "Cancelled");
          } else {
            const value = read.unwrap();
            same(
              `order ${orderName}`,
              [order?.status, order?.amount, order?.bond, order?.rateTick ?? 0],
              [value.status.tag, value.amount, value.bond, value.rate_tick]
            );
          }
          compared += 1;
        }
      }
      for (const name of ["A", "B"] as const) {
        const id = auctionId(state, name);
        const live = ok((await chain.locker.series({ series_id: id })).result);
        const row = await stored.series(id);
        same(
          `series ${name}`,
          [
            row?.lent,
            row?.borrowed,
            row?.debt,
            row?.collected,
            row?.claims,
            row?.onSale,
            row?.openSales,
            row?.nextSaleId,
            row?.recoveredCash,
            row?.recoveredClaims,
          ],
          [
            live.lent,
            live.borrowed,
            live.debt,
            live.collected,
            live.claims,
            live.on_sale,
            live.open_sales,
            live.next_sale_id,
            live.recovered_cash,
            live.recovered_claims,
          ]
        );
        compared += 1;
        for (const role of ROLES) {
          const account = keypair(state, role).publicKey();
          const balance = (await chain.claims(live.claim_token).balance({ account })).result;
          same(
            `claims ${name} ${role}`,
            (await stored.claimBalance(id, account))?.balance ?? 0n,
            balance
          );
          const obligation = (await chain.locker.obligation({ series_id: id, borrower: account }))
            .result;
          const row = await stored.obligation(id, account);
          same(
            `obligation ${name} ${role}`,
            row?.status === "Open" ? [row.debt, row.collateral] : null,
            obligation.isOk() ? [obligation.unwrap().debt, obligation.unwrap().collateral] : null
          );
          compared += 2;
        }
      }
      const usdc = USDC.contractId(PASSPHRASE);
      for (const role of ROLES) {
        const account = keypair(state, role).publicKey();
        same(
          `auction held ${role}`,
          (await stored.held("auction", usdc, account))?.amount ?? 0n,
          (await chain.auction.held({ token: usdc, owner: account })).result
        );
        same(
          `locker held ${role}`,
          (await stored.held("locker", usdc, account))?.amount ?? 0n,
          (await chain.locker.held({ token: usdc, owner: account })).result
        );
        compared += 2;
      }
      same(
        "auction reserve",
        (await stored.reserve("auction", usdc))?.amount ?? 0n,
        (await chain.auction.reserve({ token: usdc })).result
      );
      same(
        "locker reserve",
        (await stored.reserve("locker", usdc))?.amount ?? 0n,
        (await chain.locker.reserve({ token: usdc })).result
      );
      compared += 2;
      const vault = vaultAs(state, "keeper");
      for (const role of ROLES) {
        const account = keypair(state, role).publicKey();
        const live = (await vault.account({ lender: account })).result;
        same(
          `vault b-tokens ${role}`,
          (await stored.vaultAccount(account))?.bTokens ?? 0n,
          live.b_tokens
        );
        for (const name of ["A", "B"] as const) {
          const id = auctionId(state, name);
          same(
            `vault claims ${name} ${role}`,
            (await stored.vaultClaim(account, id))?.claims ?? 0n,
            (await vault.claims({ lender: account, series_id: id })).result
          );
        }
        compared += 3;
      }
      if (state.vaultCommitted === true) {
        const commitment = orderKey(state, "saved").commitment;
        const row = await stored.vaultPosition(
          auctionId(state, "A"),
          Buffer.from(commitment).toString("hex")
        );
        const live = (await vault.position({ auction_id: auctionId(state, "A"), commitment }))
          .result;
        same("vault position A", row?.status === "Open" ? row.lender : null, live?.lender ?? null);
        compared += 1;
      }
    });
  } finally {
    await archive.close();
  }
  log(`compared ${compared} values; ${problems.length} differ`);
  for (const problem of problems) log(`  ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
}

async function main() {
  const command = process.argv[2] ?? "run";
  const state = await setup();
  if (command === "verify") {
    await index(state);
    await verify(state);
    return;
  }
  await friendbot(state);
  const before = await guardPrice(state);
  await fund(state);
  const after = await guardPrice(state);
  log(`guard price of tUSDM1 in USDC before issuing collateral ${before}, after ${after}`);
  if ((after > before ? after - before : before - after) * 100n > before * 2n) {
    throw new Error("buying collateral moved the oracle price by more than 2%; stopping");
  }
  startApi(state);
  startKeeper(state);
  await createAuctions(state);
  plan(state);
  await vaultQueues(state);
  await index(state);
  const schedule = state.schedule;
  if (schedule === undefined) throw new Error("no schedule");
  await until(schedule.commitStart, "the commit window");
  await commitAll(state);
  await keeperCommitsQueued(state);
  await index(state);
  await until(schedule.commitEnd, "the reveal window");
  await revealAll(state);
  await index(state);
  await until(schedule.revealEnd, "clearing");
  await keeperSettles(state);
  await duringTheLoan(state);
  await index(state);
  await until(schedule.windowEnd, "the end of the repurchase window");
  await afterTheWindow(state);
  await index(state);
  await vaultAfterTheWindow(state);
  await index(state);
  recordKeeper(state);
  await verify(state);
  if (alive(state.keeperPid) && state.keeperPid !== undefined) process.kill(state.keeperPid);
  if (alive(state.apiPid) && state.apiPid !== undefined) process.kill(state.apiPid);
  log(`every step and its transaction: ${STATE}`);
}

function transient(error: unknown): boolean {
  const text =
    error instanceof Error
      ? `${error.name} ${error.message} ${String(error.cause ?? "")}`
      : String(error);
  return /fetch failed|Account not found|AxiosError|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|status code (429|5\d\d)/.test(
    text
  );
}

for (let attempt = 1; ; attempt += 1) {
  try {
    await main();
    break;
  } catch (error) {
    if (!transient(error) || attempt >= 20) throw error;
    log(
      `network error (${error instanceof Error ? error.message : String(error)}); resuming in 30 s`
    );
    await sleep(30_000);
  }
}
