import { locker, rateFeed } from "@usance/sdk";
import { TESTNET } from "@/config/testnet";
import { patiently, refusal } from "@/lib/rpc";
import type { RateRule, TenorRecord } from "./types";

function clients(rpcUrl: string) {
  const options = { rpcUrl, networkPassphrase: TESTNET.networkPassphrase };
  return {
    locker: new locker.Client({ ...options, contractId: TESTNET.contracts.locker }),
    feed: new rateFeed.Client({ ...options, contractId: TESTNET.contracts.rateFeed }),
  };
}

type Clients = ReturnType<typeof clients>;

async function published(c: Clients, termDays: number): Promise<TenorRecord["published"]> {
  const call = await patiently(() => c.feed.term_rate({ term_days: termDays }));
  const reason = refusal(call, rateFeed.Error);
  if (reason === "ThinWindow") {
    return null;
  }
  if (reason !== null) {
    throw new Error(`the ${termDays}-day term rate: ${reason}`);
  }
  const rate = call.result.unwrap();
  return { rateBp: rate.rate_tick, auctions: rate.auctions, volume: rate.volume };
}

export async function readFeed(
  rpcUrl: string
): Promise<{ rule: RateRule; published: TenorRecord["published"][] }> {
  const c = clients(rpcUrl);
  const [index, rates] = await Promise.all([
    patiently(() => c.feed.index()),
    Promise.all(TESTNET.terms.map((termDays) => published(c, termDays))),
  ]);
  return {
    rule: {
      lookbackSeconds: Number(index.result.lookback),
      minAuctions: index.result.min_auctions,
    },
    published: rates,
  };
}

export async function readBreaker(rpcUrl: string): Promise<number> {
  return (await patiently(() => clients(rpcUrl).locker.sale_breaker())).result;
}
