import { cacheLife } from "next/cache";
import { serverEnv } from "@/config/env";
import { TESTNET } from "@/config/testnet";
import { historyApi } from "@/lib/history";
import { readBreaker, readFeed } from "./chain";
import { currentTo } from "./queries";
import type { RateBook } from "./types";

async function cachedFeed() {
  "use cache";
  cacheLife("minutes");
  return readFeed(serverEnv().USANCE_RPC_URL);
}

export async function getRates(): Promise<RateBook> {
  const [feed, auctions, status, ...history] = await Promise.all([
    cachedFeed(),
    historyApi.auctions(),
    historyApi.status(),
    ...TESTNET.terms.map((termDays) => historyApi.rates(termDays)),
  ]);
  const collateral = new Map(auctions.map((item) => [item.id, item.collateralToken]));
  return {
    rule: feed.rule,
    currentTo: currentTo(status),
    tenors: TESTNET.terms.map((termDays, at) => ({
      termDays,
      published: feed.published[at] ?? null,
      records: (history[at] ?? []).map((record) => {
        const token = collateral.get(record.auctionId);
        return {
          auctionId: record.auctionId,
          collateral:
            token === undefined
              ? "Unknown"
              : (TESTNET.collaterals.find((item) => item.id === token)?.code ?? "Unknown"),
          rateBp: record.rateTick,
          matched: BigInt(record.matched),
          revealEnd: Number(record.revealEnd),
        };
      }),
    })),
  };
}

export async function getBreaker(): Promise<number> {
  return readBreaker(serverEnv().USANCE_RPC_URL);
}

export async function auctionIds(): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  return (await historyApi.auctions()).map((item) => item.id);
}
