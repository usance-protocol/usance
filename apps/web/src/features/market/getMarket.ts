import { cacheLife } from "next/cache";
import { serverEnv } from "@/config/env";
import { readMarket } from "./chain";
import type { MarketResult } from "./types";

export async function getMarket(): Promise<MarketResult> {
  "use cache";
  cacheLife("minutes");
  try {
    const market = await readMarket(serverEnv().USANCE_RPC_URL, Math.floor(Date.now() / 1000));
    return { ok: true, market };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error("the market could not be read from Stellar Testnet", error);
    return { ok: false, reason };
  }
}
