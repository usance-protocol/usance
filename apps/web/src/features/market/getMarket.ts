import { serverEnv } from "@/config/env";
import { sampleMarket } from "./sample";
import type { MarketSnapshot } from "./types";

export async function getMarket(): Promise<MarketSnapshot> {
  const env = serverEnv();
  if (env.USANCE_DATA === "sample") return sampleMarket();
  throw new Error("live market data is not wired yet; set USANCE_DATA=sample");
}
