import { execFileSync } from "node:child_process";
import { join } from "node:path";

import {
  Address,
  Asset,
  contract,
  Keypair,
  Operation,
  rpc,
  TransactionBuilder,
  xdr,
  type Transaction,
} from "@stellar/stellar-sdk";
import {
  auction,
  claimToken,
  commitment,
  lendVault,
  newSalt,
  QUICKNET_RELAYS,
  sealRate,
} from "@usance/sdk";

import { deliver } from "../dist/adapters/deliver.js";
import {
  holdsNoRole,
  RpcChainReader,
  RpcNetwork,
  RpcSubmitter,
  type Connection,
  type Contracts,
} from "../dist/adapters/rpc.js";
import { key } from "../dist/domain/plan.js";
import {
  EXTEND_TO_LEDGERS,
  KEEP_ABOVE_LEDGERS,
  instances,
  sharedRecords,
  type Holdings,
} from "../dist/domain/rent.js";
import { instanceKey, recordKey } from "../dist/adapters/keys.js";
import { RpcRent } from "../dist/adapters/rent.js";
import type { Rent, RentReport } from "../dist/ports/rent.js";
import { DrandSeals } from "../dist/adapters/seals.js";
import { Keeper, type Attempt, type Duties } from "../dist/keeper.js";

const RPC_URL = process.env.USANCE_LOCAL_RPC_URL ?? "http://localhost:8000/rpc";
const FRIENDBOT = new URL("/friendbot", RPC_URL).toString();
const PASSPHRASE = "Standalone Network ; February 2017";
const WASM = join(import.meta.dirname, "../../../target/wasm32v1-none/release");
const BLEND = join(import.meta.dirname, "../../../contracts/lend_vault/blend");
const UNIT = 10_000_000n;
const connection: Connection = { rpcUrl: RPC_URL, passphrase: PASSPHRASE };
const server = new rpc.Server(RPC_URL, { allowHttp: true });
const network = new RpcNetwork(connection, 500);

const log = (message: string) =>
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

function name(order: { owner: string; commitment: Uint8Array }): string {
  return `${order.owner}:${Buffer.from(order.commitment).toString("hex")}`;
}

function check(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`check failed: ${message}`);
  }
}

async function ready(): Promise<void> {
  let last = "no answer yet";
  for (let tries = 0; tries < 120; tries += 1) {
    try {
      const health = await server.getHealth();
      if (health.status === "healthy") {
        return;
      }
      last = `status ${health.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error(`no healthy RPC at ${RPC_URL}: ${last}`);
}

async function fund(account: Keypair): Promise<void> {
  for (let tries = 0; tries < 120; tries += 1) {
    const response = await fetch(`${FRIENDBOT}?addr=${account.publicKey()}`);
    if (response.ok) {
      return;
    }
    if (response.status < 500) {
      throw new Error(`friendbot refused ${account.publicKey()}: ${response.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("friendbot did not start");
}

function stellar(command: string[], options: string[], constructor: string[] = []): string {
  const net = ["--rpc-url", RPC_URL, "--network-passphrase", PASSPHRASE];
  const tail = constructor.length > 0 ? ["--", ...constructor] : [];
  return execFileSync("stellar", [...command, ...options, ...net, ...tail], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function deploy(payer: Keypair, wasm: string, ...constructor: string[]): string {
  return deployFile(payer, join(WASM, `${wasm}.wasm`), ...constructor);
}

function deployFile(payer: Keypair, wasmPath: string, ...constructor: string[]): string {
  return stellar(
    ["contract", "deploy"],
    ["--source-account", payer.secret(), "--wasm", wasmPath],
    constructor
  );
}

function invoke(signer: Keypair, id: string, ...call: string[]): string {
  return stellar(["contract", "invoke"], ["--source-account", signer.secret(), "--id", id], call);
}

async function classic(source: Keypair, build: (tx: TransactionBuilder) => void): Promise<void> {
  const account = await server.getAccount(source.publicKey());
  const builder = new TransactionBuilder(account, { fee: "1000", networkPassphrase: PASSPHRASE });
  build(builder);
  const transaction: Transaction = builder.setTimeout(30).build();
  transaction.sign(source);
  const outcome = await deliver(network, transaction);
  check(outcome.kind === "landed", `classic transaction ${JSON.stringify(outcome)}`);
}

async function now(): Promise<bigint> {
  return BigInt((await server.getLatestLedger()).closeTime);
}

async function until(time: bigint, what: string): Promise<void> {
  log(`waiting for ${what}`);
  while ((await now()) < time) {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
}

function client(contractId: string, signer: Keypair): auction.Client {
  return new auction.Client({
    contractId,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    allowHttp: true,
    publicKey: signer.publicKey(),
    ...contract.basicNodeSigner(signer, PASSPHRASE),
  });
}

interface Sendable<T> {
  signAndSend(): Promise<{ result: T }>;
}

async function send<T>(label: string, run: Promise<Sendable<T>>): Promise<T> {
  const sent = await (await run).signAndSend();
  log(label);
  return sent.result;
}

function ok<T>(answer: { isOk(): boolean; unwrap(): T; unwrapErr(): { message: string } }): T {
  if (!answer.isOk()) {
    throw new Error(answer.unwrapErr().message);
  }
  return answer.unwrap();
}

async function balance(token: string, owner: string): Promise<bigint> {
  const sac = new claimToken.Client({
    contractId: token,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    allowHttp: true,
  });
  return (await sac.balance({ account: owner })).result;
}

async function main(): Promise<void> {
  await ready();
  const admin = Keypair.random();
  const issuer = Keypair.random();
  const keeperA = Keypair.random();
  const keeperB = Keypair.random();
  const lenders = [Keypair.random(), Keypair.random(), Keypair.random()];
  for (const account of [admin, issuer, keeperA, keeperB, ...lenders]) {
    await fund(account);
  }
  log("funded the accounts");

  const usd = new Asset("USDC", issuer.publicKey());
  const col = new Asset("CETES", issuer.publicKey());
  for (const asset of [usd, col]) {
    stellar(
      ["contract", "asset", "deploy"],
      ["--source-account", issuer.secret(), "--asset", `${asset.code}:${asset.issuer}`]
    );
  }
  for (const lender of lenders) {
    await classic(lender, (tx) => tx.addOperation(Operation.changeTrust({ asset: usd })));
    await classic(issuer, (tx) =>
      tx.addOperation(
        Operation.payment({ destination: lender.publicKey(), asset: usd, amount: "100" })
      )
    );
  }
  log("issued USDC to the lenders");

  const g = admin.publicKey();
  const claim = stellar(
    ["contract", "upload"],
    ["--source-account", admin.secret(), "--wasm", join(WASM, "usance_claim_token.wasm")]
  );
  const guard = deploy(admin, "usance_oracle_guard", "--admin", g, "--guardian", g);
  const contracts: Contracts = {
    timelock: deploy(
      admin,
      "usance_timelock",
      "--min_delay",
      "0",
      "--proposers",
      `["${g}"]`,
      "--cancellers",
      `["${g}"]`
    ),
    oracleGuard: guard,
    auction: deploy(admin, "usance_auction", "--admin", g, "--guardian", g, "--oracle", guard),
    locker: "",
    rateFeed: "",
    lendVault: "",
  };
  contracts.locker = deploy(
    admin,
    "usance_locker",
    "--admin",
    g,
    "--guardian",
    g,
    "--auction",
    contracts.auction,
    "--claim_wasm",
    claim
  );
  contracts.rateFeed = deploy(
    admin,
    "usance_rate_feed",
    "--index",
    JSON.stringify({
      auction: contracts.auction,
      purchase_token: usd.contractId(PASSPHRASE),
      collaterals: [col.contractId(PASSPHRASE)],
      lookback: 2_592_000,
      weight_cap: "100000000000",
      min_auctions: 3,
      min_volume: "0",
    })
  );
  log(`deployed ${JSON.stringify(contracts)}`);

  const asAdmin = client(contracts.auction, admin);
  await send("set the locker", asAdmin.set_locker({ locker: contracts.locker }));

  const blnd = new Asset("BLND", issuer.publicKey());
  stellar(
    ["contract", "asset", "deploy"],
    ["--source-account", issuer.secret(), "--asset", `BLND:${issuer.publicKey()}`]
  );
  await classic(admin, (tx) =>
    tx
      .addOperation(Operation.changeTrust({ asset: blnd }))
      .addOperation(Operation.changeTrust({ asset: usd }))
  );
  await classic(issuer, (tx) =>
    tx
      .addOperation(Operation.payment({ destination: g, asset: blnd, amount: "1000" }))
      .addOperation(Operation.payment({ destination: g, asset: usd, amount: "25" }))
  );
  const comet = deployFile(admin, join(BLEND, "comet.wasm"));
  invoke(
    admin,
    comet,
    "init",
    "--controller",
    g,
    "--tokens",
    JSON.stringify([blnd.contractId(PASSPHRASE), usd.contractId(PASSPHRASE)]),
    "--weights",
    JSON.stringify(["8000000", "2000000"]),
    "--balances",
    JSON.stringify(["10000000000", "250000000"]),
    "--swap_fee",
    "30000"
  );
  const backstop = deployFile(
    admin,
    join(BLEND, "backstop.wasm"),
    "--backstop_token",
    comet,
    "--emitter",
    g,
    "--blnd_token",
    blnd.contractId(PASSPHRASE),
    "--usdc_token",
    usd.contractId(PASSPHRASE),
    "--pool_factory",
    g,
    "--drop_list",
    "[]"
  );
  const blendOracle = deployFile(admin, join(BLEND, "oracle_mock.wasm"));
  const pool = deployFile(
    admin,
    join(BLEND, "pool.wasm"),
    "--admin",
    g,
    "--name",
    "Usance local",
    "--oracle",
    blendOracle,
    "--bstop_rate",
    "1000000",
    "--max_positions",
    "4",
    "--min_collateral",
    "0",
    "--backstop_id",
    backstop,
    "--blnd_id",
    blnd.contractId(PASSPHRASE)
  );
  const reserve = JSON.stringify({
    c_factor: 9_000_000,
    decimals: 7,
    enabled: true,
    index: 0,
    l_factor: 9_500_000,
    max_util: 9_500_000,
    r_base: 100_000,
    r_one: 500_000,
    r_three: 15_000_000,
    r_two: 5_000_000,
    reactivity: 20,
    supply_cap: "1000000000000000000",
    util: 8_500_000,
  });
  invoke(
    admin,
    pool,
    "queue_set_reserve",
    "--asset",
    usd.contractId(PASSPHRASE),
    "--metadata",
    reserve
  );
  invoke(admin, pool, "set_reserve", "--asset", usd.contractId(PASSPHRASE));
  invoke(admin, pool, "set_status", "--pool_status", "2");
  contracts.lendVault = deploy(
    admin,
    "usance_lend_vault",
    "--admin",
    g,
    "--guardian",
    g,
    "--setup",
    JSON.stringify({
      auction: contracts.auction,
      pool,
      asset: usd.contractId(PASSPHRASE),
      blnd: blnd.contractId(PASSPHRASE),
      cap: "10000000000",
    })
  );
  log(`a Blend pool ${pool} on its real Wasm, On-Ice, and the lend vault ${contracts.lendVault}`);

  const saver = lenders[0];
  check(saver !== undefined, "a lender exists");
  if (saver === undefined) {
    return;
  }
  const vault = new lendVault.Client({
    contractId: contracts.lendVault,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    allowHttp: true,
    publicKey: saver.publicKey(),
    ...contract.basicNodeSigner(saver, PASSPHRASE),
  });
  const saverBefore = await balance(usd.contractId(PASSPHRASE), saver.publicKey());
  ok(
    await send(
      "the saver deposited 20 USDC through Blend",
      vault.deposit({ lender: saver.publicKey(), amount: 20n * UNIT })
    )
  );
  const shares = (await vault.account({ lender: saver.publicKey() })).result.b_tokens;
  check(shares > 0n, "the vault recorded the b-tokens Blend minted");
  ok(
    await send(
      "the saver withdrew every b-token",
      vault.withdraw({ lender: saver.publicKey(), b_tokens: shares, to: saver.publicKey() })
    )
  );
  const saverAfter = await balance(usd.contractId(PASSPHRASE), saver.publicKey());
  check(
    saverBefore - saverAfter <= 2n,
    `the saver lost at most rounding: ${saverBefore - saverAfter}`
  );
  check((await vault.shares()).result === 0n, "the vault records no b-tokens after the withdrawal");

  check(
    (await holdsNoRole(connection, contracts, keeperA.publicKey())).length === 0,
    "keeper A holds no role"
  );
  const adminRoles = await holdsNoRole(connection, contracts, g);
  check(
    [
      "auction admin",
      "auction guardian",
      "locker admin",
      "oracleGuard admin",
      "timelock proposer",
    ].every((role) => adminRoles.includes(role)),
    `the admin's roles are found: ${adminRoles.join(", ")}`
  );

  const start = await now();
  const commitEnd = start + 30n;
  const revealEnd = commitEnd + 60n;
  const window = { commit_start: start, commit_end: commitEnd, reveal_end: revealEnd };
  const base = {
    purchase_token: usd.contractId(PASSPHRASE),
    collateral_token: col.contractId(PASSPHRASE),
    term_days: 1,
    rate_cap_ticks: 5_000,
    min_order: UNIT,
    bond_bps: 50,
    initial_margin_bps: 12_000,
    maintenance_margin_bps: 11_000,
    servicing_fee_bps: 30,
    repurchase_window: 1_800n,
    liquidation: {
      buf_bps: 12_000,
      cut_bps: 9_900,
      step: 60n,
      tail: 3_600n,
      cusp_bps: 6_000,
      penalty_bps: 500,
      starter_share_bps: 2_000,
      dust: 100_000n,
      cap: 1_000n * UNIT,
    },
  };
  const failing = ok(
    await send(
      "created auction 0",
      asAdmin.create_auction({ terms: { ...base, min_funding: 1_000n * UNIT }, window })
    )
  );
  const cancelled = ok(
    await send(
      "created auction 1",
      asAdmin.create_auction({ terms: { ...base, min_funding: UNIT }, window })
    )
  );

  const purchase = usd.contractId(PASSPHRASE);
  const before = new Map<string, bigint>();
  for (const lender of lenders) {
    before.set(lender.publicKey(), await balance(purchase, lender.publicKey()));
  }
  const sealed: {
    lender: Keypair;
    auctionId: number;
    order: auction.OrderKey;
    tick: number;
    salt: Uint8Array;
  }[] = [];
  for (const [index, lender] of lenders.entries()) {
    for (const auctionId of [failing, cancelled]) {
      const tick = 100 + index;
      const salt = newSalt();
      const seal = commitment({
        networkPassphrase: PASSPHRASE,
        auction: contracts.auction,
        key: { auctionId },
        owner: lender.publicKey(),
        side: "Offer",
        rateTick: tick,
        salt,
      });
      const ciphertext =
        index === 2 && auctionId === failing
          ? Buffer.from(await sealRate({ rateTick: tick, salt, commitEnd }))
          : null;
      const order = ok(
        await send(
          `lender ${index} committed to auction ${auctionId}${ciphertext === null ? "" : " with a sealed rate"}`,
          client(contracts.auction, lender).commit_offer({
            auction_id: auctionId,
            lender: lender.publicKey(),
            amount: 10n * UNIT,
            commitment: Buffer.from(seal),
            sealed: ciphertext,
          })
        )
      );
      sealed.push({ lender, auctionId, order, tick, salt });
    }
  }
  await send(
    "the guardian cancelled auction 1",
    asAdmin.cancel_auction({ auction_id: cancelled, caller: g })
  );
  await send(
    "the admin set the market's terms",
    asAdmin.set_market({ terms: { ...base, min_funding: 1_000n * UNIT } })
  );
  const slotWindow = {
    commit_start: revealEnd + 40n,
    commit_end: revealEnd + 50n,
    reveal_end: revealEnd + 60n,
  };
  const scheduleId = ok(
    await send(
      "the admin added a calendar of one auction",
      asAdmin.add_schedule({
        schedule: {
          purchase_token: base.purchase_token,
          collateral_token: base.collateral_token,
          term_days: base.term_days,
          first: slotWindow,
          every: 86_400n,
          open_ahead: 3_600n,
          slots: 1,
        },
      })
    )
  );

  const limits = { cycleMs: 120_000, maxDueLedgers: 30, minBalance: 1n };
  const duties: Duties = {
    passphrase: PASSPHRASE,
    auction: contracts.auction,
    seals: new DrandSeals(QUICKNET_RELAYS, 2),
    vault: {
      address: contracts.lendVault,
      asset: usd.contractId(PASSPHRASE),
      history: { queued: async () => [], holders: async () => [] },
    },
  };
  const keeper = (signer: Keypair) =>
    new Keeper(
      new RpcChainReader(connection, contracts, signer.publicKey()),
      new RpcSubmitter(
        connection,
        contracts,
        signer,
        { floor: 100, ceiling: 100_000_000 },
        network
      ),
      limits,
      () => Date.now(),
      null,
      duties
    );
  const keepers = [keeper(keeperA), keeper(keeperB)];
  const attempts: Attempt[] = [];
  const problems: string[] = [];
  await until(commitEnd, "the reveal window");
  for (const order of sealed.filter((item) => item.auctionId === failing).slice(0, 2)) {
    ok(
      await send(
        `revealed ${order.lender.publicKey()}'s order in auction ${order.auctionId}`,
        client(contracts.auction, order.lender).reveal({
          auction_id: order.auctionId,
          key: order.order,
          rate_tick: order.tick,
          salt: Buffer.from(order.salt),
        })
      )
    );
  }
  log("keepers run through the reveal window");
  while ((await now()) < revealEnd) {
    const reports = await Promise.all(keepers.map((each) => each.cycle()));
    for (const report of reports) {
      attempts.push(...report.attempts);
      problems.push(...report.problems);
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }

  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    const reports = await Promise.all(keepers.map((each) => each.cycle()));
    for (const report of reports) {
      attempts.push(...report.attempts);
    }
    for (const report of reports) {
      problems.push(...report.problems);
    }
    const settledAll = reports.every((report) => report.tracked === 0);
    if (settledAll && (await now()) > slotWindow.reveal_end) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }

  const landed = new Map<string, number>();
  for (const { job, outcome } of attempts) {
    log(`${key(job)} ${outcome.kind}${"reason" in outcome ? ` ${outcome.reason}` : ""}`);
    check(
      outcome.kind !== "expired" && outcome.kind !== "rejected",
      `${key(job)} was ${outcome.kind}`
    );
    if (outcome.kind === "landed") {
      landed.set(key(job), (landed.get(key(job)) ?? 0) + 1);
    }
  }
  const sealedOrder = sealed.find(
    (order) => order.auctionId === failing && order.lender === lenders[2]
  );
  check(sealedOrder !== undefined, "lender 2 sealed a rate in auction 0");
  const expected = [
    `reveal:${failing}:${sealedOrder === undefined ? "" : name(sealedOrder.order)}`,
    `clear:${failing}`,
    ...sealed.map((order) => `refund:${order.auctionId}:${name(order.order)}`),
  ];
  for (const name of expected) {
    check(landed.get(name) === 1, `${name} landed once, not ${landed.get(name) ?? 0} times`);
  }
  check(landed.size === expected.length, `nothing else landed: ${[...landed.keys()].join(", ")}`);

  const reader = new auction.Client({
    contractId: contracts.auction,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    allowHttp: true,
  });
  const opens = attempts.filter(({ job }) => job.kind === "openScheduled");
  const reasons = opens.map(({ outcome }) =>
    outcome.kind === "refused" ? outcome.reason : outcome.kind
  );
  check(
    reasons.includes("OracleFailed") &&
      reasons.every((reason) => reason === "OracleFailed" || reason === "SlotMissed"),
    `with no working price, every keeper refused to open the calendar's auction and paid nothing, until its time passed: ${[...new Set(reasons)].join(", ")}`
  );
  check(
    ((await reader.opened({ schedule_id: scheduleId, slot: 0 })).result ?? null) === null,
    "no auction was opened without a price"
  );
  check(
    problems.some(
      (problem) => problem === `calendar ${scheduleId}: its next auction was refused (OracleFailed)`
    ),
    "health reported the refused price"
  );
  check(
    ok((await reader.auction({ auction_id: failing })).result).status.tag === "Failed",
    "auction 0 failed"
  );
  for (const order of sealed) {
    const status = ok(
      (await reader.order({ auction_id: order.auctionId, key: order.order })).result
    ).status.tag;
    check(status === "Refunded", `order ${order.auctionId}/${name(order.order)} is ${status}`);
  }
  for (const lender of lenders) {
    const now = await balance(purchase, lender.publicKey());
    check(
      now === before.get(lender.publicKey()),
      `lender ${lender.publicKey()} has every unit back`
    );
  }
  log(
    `passed: ${expected.length} calls landed once each across two keepers; ${attempts.length} attempts in all`
  );

  const orderKeys = sealed.map((order) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: Address.fromString(contracts.auction).toScAddress(),
        key: xdr.ScVal.scvVec([
          xdr.ScVal.scvSymbol("Order"),
          xdr.ScVal.scvU32(order.auctionId),
          xdr.ScVal.scvMap([
            new xdr.ScMapEntry({
              key: xdr.ScVal.scvSymbol("commitment"),
              val: xdr.ScVal.scvBytes(Buffer.from(order.order.commitment)),
            }),
            new xdr.ScMapEntry({
              key: xdr.ScVal.scvSymbol("owner"),
              val: Address.fromString(order.order.owner).toScVal(),
            }),
          ]),
        ]),
        durability: xdr.ContractDataDurability.persistent,
      })
    )
  );
  const lives = async (keys: ReturnType<typeof recordKey>[]) => {
    const latest = (await server.getLatestLedger()).sequence;
    const found = (await server.getLedgerEntries(...keys)).entries;
    return new Map(
      found.map((entry) => [entry.key.toXDR("hex"), (entry.liveUntilLedgerSeq ?? 0) - latest])
    );
  };
  const ordersBefore = await lives(orderKeys);

  const seen: Holdings[] = [];
  let livesBeforeRent = new Map<string, number>();
  const paying = new RpcRent(connection, server, keeperA, network, 2_000_000_000);
  const watching: Rent = {
    async pass(holdings: Holdings): Promise<RentReport> {
      seen.push(holdings);
      livesBeforeRent = await lives([
        ...instances(holdings).map(instanceKey),
        ...sharedRecords(holdings).map(recordKey),
      ]);
      return paying.pass(holdings);
    },
  };
  const landlord = new Keeper(
    new RpcChainReader(connection, contracts, keeperA.publicKey()),
    new RpcSubmitter(connection, contracts, keeperA, { floor: 100, ceiling: 100_000_000 }, network),
    limits,
    () => Date.now(),
    { rent: watching, everyLedgers: 1, contracts }
  );
  const first = await landlord.cycle();
  const firstRent = first.rent;
  check(
    firstRent !== null && firstRent.extended > 0,
    `the first rent pass extended entries: ${JSON.stringify(firstRent, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`
  );
  check(
    firstRent !== null && firstRent.problems.length === 0,
    `rent raised no problem: ${firstRent?.problems.join("; ")}`
  );
  const held = seen[0];
  check(held !== undefined, "the keeper handed its holdings to the rent job");
  if (held === undefined || firstRent === null) {
    return;
  }
  const shared = [...instances(held).map(instanceKey), ...sharedRecords(held).map(recordKey)];
  const after = await lives(shared);
  check(after.size >= 9, `the shared records exist: ${after.size}`);
  let lifted = 0;
  for (const [keyHex, liveFor] of after) {
    check(liveFor >= KEEP_ABOVE_LEDGERS, `entry ${keyHex.slice(0, 24)} lives ${liveFor} ledgers`);
    if ((livesBeforeRent.get(keyHex) ?? 0) < KEEP_ABOVE_LEDGERS) {
      check(
        liveFor >= EXTEND_TO_LEDGERS - 100,
        `due entry ${keyHex.slice(0, 24)} reached 120 days`
      );
      lifted += 1;
    }
  }
  check(lifted > 0, "some shared records were below 60 days and were lifted");
  const ordersAfter = await lives(orderKeys);
  for (const [keyHex, liveFor] of ordersAfter) {
    const earlier = ordersBefore.get(keyHex) ?? 0;
    check(
      liveFor <= earlier,
      `a user's order was not extended by the keeper (${earlier} -> ${liveFor})`
    );
  }

  await new Promise((resolve) => setTimeout(resolve, 2_000));
  const second = await landlord.cycle();
  check(second.rent !== null && second.rent.extended === 0, "a second rent pass extends nothing");
  log(
    `rent: ${firstRent.extended} entries extended to 120 days (${lifted} of ${after.size} shared records were below 60 days, plus their code) for ${firstRent.paid} stroops; users' orders untouched; a second pass extended nothing`
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
