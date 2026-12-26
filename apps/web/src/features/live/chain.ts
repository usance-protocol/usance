import { auction, lendVault, locker, oracleGuard, timelock } from "@usance/sdk";
import { TESTNET } from "@/config/testnet";
import { patiently, refusal } from "@/lib/rpc";
import type { LiveReadings, PriceState } from "./types";

function clients(rpcUrl: string) {
  const options = { rpcUrl, networkPassphrase: TESTNET.networkPassphrase };
  return {
    auction: new auction.Client({ ...options, contractId: TESTNET.contracts.auction }),
    locker: new locker.Client({ ...options, contractId: TESTNET.contracts.locker }),
    guard: new oracleGuard.Client({ ...options, contractId: TESTNET.contracts.oracleGuard }),
    timelock: new timelock.Client({ ...options, contractId: TESTNET.contracts.timelock }),
    vault: new lendVault.Client({ ...options, contractId: TESTNET.contracts.lendVault }),
  };
}

type Clients = ReturnType<typeof clients>;

async function readPrice(
  c: Clients,
  token: (typeof TESTNET.collaterals)[number]
): Promise<PriceState> {
  const [record, paused, priced] = await Promise.all([
    patiently(() => c.guard.sources({ token: token.id })),
    patiently(() => c.guard.is_paused({ token: token.id })),
    patiently(() => c.guard.price({ base: token.id, quote: TESTNET.usdc })),
  ]);
  const reason = refusal(priced, oracleGuard.OracleError);
  const config = record.result?.config ?? null;
  return {
    id: token.id,
    code: token.code,
    standIn: token.standIn,
    limit: config === null ? null : config.limit.tag,
    sources: config?.sources.length ?? 0,
    quorum: config?.quorum ?? 0,
    since: record.result === null ? null : Number(record.result.since),
    paused: paused.result,
    price: reason === null ? priced.result.unwrap() : null,
    refusal: reason,
  };
}

export async function readLive(rpcUrl: string): Promise<LiveReadings> {
  const c = clients(rpcUrl);
  const [paused, vaultPaused, breaker, delay, prices] = await Promise.all([
    patiently(() => c.auction.paused()),
    patiently(() => c.vault.paused()),
    patiently(() => c.locker.sale_breaker()),
    patiently(() => c.timelock.min_delay()),
    Promise.all(TESTNET.collaterals.map((token) => readPrice(c, token))),
  ]);
  const latestLedger = paused.simulation?.latestLedger;
  if (latestLedger === undefined) {
    throw new Error("the RPC returned no ledger with the simulation");
  }
  return {
    latestLedger,
    auctionsPaused: paused.result,
    vaultPaused: vaultPaused.result,
    saleBreaker: breaker.result,
    delayLedgers: delay.result,
    prices,
  };
}
