import { auction, rateFeed } from "@usance/sdk";
import { collateralCode, isListed, TESTNET } from "@/config/testnet";
import { historyApi } from "@/lib/history";
import { patiently, refusal } from "@/lib/rpc";
import type { ClearedAuction, ListedMarket, MarketSnapshot, NextAuction, TenorRate } from "./types";

const HISTORY = 12;
const RECENT = 6;
const CALENDARS = 64;
function clients(rpcUrl: string) {
  const options = { rpcUrl, networkPassphrase: TESTNET.networkPassphrase };
  return {
    auction: new auction.Client({ ...options, contractId: TESTNET.contracts.auction }),
    feed: new rateFeed.Client({ ...options, contractId: TESTNET.contracts.rateFeed }),
  };
}

type Clients = ReturnType<typeof clients>;

async function cleared(): Promise<ClearedAuction[]> {
  const auctions = await historyApi.auctions();
  return auctions.flatMap((item) =>
    item.status === "Cleared" &&
    item.rateTick !== null &&
    item.matched !== null &&
    isListed(item.collateralToken, item.termDays)
      ? [
          {
            id: item.id,
            collateral: collateralCode(item.collateralToken),
            termDays: item.termDays,
            rateBp: item.rateTick,
            matched: BigInt(item.matched),
          },
        ]
      : []
  );
}

async function termRate(c: Clients, termDays: number): Promise<number | null> {
  const call = await patiently(() => c.feed.term_rate({ term_days: termDays }));
  const reason = refusal(call, rateFeed.Error);
  if (reason === "ThinWindow") {
    return null;
  }
  if (reason !== null) {
    throw new Error(`the ${termDays}-day term rate: ${reason}`);
  }
  return call.result.unwrap().rate_tick;
}

async function upcoming(c: Clients, now: number): Promise<NextAuction[]> {
  const found: NextAuction[] = [];
  for (let id = 0; id < CALENDARS; id += 1) {
    const call = await patiently(() => c.auction.schedule({ schedule_id: id }));
    const reason = refusal(call, auction.Error);
    if (reason === "ScheduleNotFound") {
      break;
    }
    if (reason !== null) {
      throw new Error(`calendar ${id}: ${reason}`);
    }
    const { schedule, ended } = call.result.unwrap();
    if (ended || !isListed(schedule.collateral_token, schedule.term_days)) {
      continue;
    }
    const opensAt = nextOpening(
      Number(schedule.first.commit_start),
      Number(schedule.every),
      schedule.slots,
      now
    );
    if (opensAt !== null) {
      found.push({
        termDays: schedule.term_days,
        collateral: collateralCode(schedule.collateral_token),
        opensAt,
      });
    }
  }
  return found;
}

export function nextOpening(
  first: number,
  every: number,
  slots: number,
  now: number
): number | null {
  const slot = now <= first ? 0 : Math.ceil((now - first) / every);
  return slot < slots ? first + slot * every : null;
}

export function earliest(candidates: NextAuction[]): NextAuction | null {
  return candidates.reduce<NextAuction | null>(
    (best, item) => (best === null || item.opensAt < best.opensAt ? item : best),
    null
  );
}

async function listedMarkets(c: Clients): Promise<ListedMarket[]> {
  const found: ListedMarket[] = [];
  for (const collateral of TESTNET.collaterals) {
    for (const termDays of TESTNET.terms) {
      const call = await patiently(() =>
        c.auction.market({
          purchase_token: TESTNET.usdc,
          collateral_token: collateral.id,
          term_days: termDays,
        })
      );
      const reason = refusal(call, auction.Error);
      if (reason === "MarketNotFound") {
        continue;
      }
      if (reason !== null) {
        throw new Error(`the ${collateral.code} ${termDays}-day market: ${reason}`);
      }
      const { terms, paused } = call.result.unwrap();
      found.push({
        collateral: collateral.id,
        code: collateral.code,
        name: collateral.name,
        standIn: collateral.standIn,
        termDays,
        initialMarginBps: terms.initial_margin_bps,
        maintenanceMarginBps: terms.maintenance_margin_bps,
        servicingFeeBps: terms.servicing_fee_bps,
        bondBps: terms.bond_bps,
        paused,
      });
    }
  }
  return found;
}

export async function readMarket(rpcUrl: string, now: number): Promise<MarketSnapshot> {
  const c = clients(rpcUrl);
  const done = await cleared();
  const soon = await upcoming(c, now);
  const tenors: TenorRate[] = await Promise.all(
    TESTNET.terms.map(async (termDays) => ({
      termDays,
      rateBp: await termRate(c, termDays),
      history: done
        .filter((item) => item.termDays === termDays)
        .slice(0, HISTORY)
        .reverse()
        .map((item) => ({ auctionId: item.id, rateBp: item.rateBp, matched: item.matched })),
      next: earliest(soon.filter((item) => item.termDays === termDays)),
    }))
  );
  return {
    asOf: now,
    tenors,
    recent: done.slice(0, RECENT),
    cleared: {
      count: done.length,
      matched: done.reduce((sum, item) => sum + item.matched, BigInt(0)),
    },
    next: earliest(soon),
    markets: await listedMarkets(c),
  };
}
