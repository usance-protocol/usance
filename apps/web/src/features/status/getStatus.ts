import { serverEnv } from "@/config/env";
import { liveStatus } from "./sources/live";
import { sampleStatus } from "./sources/sample";
import type { ProtocolStatus } from "./types";

export async function getStatus(): Promise<ProtocolStatus> {
  const env = serverEnv();
  return env.USANCE_DATA === "live"
    ? liveStatus(env.USANCE_API_URL, env.USANCE_RPC_URL)
    : sampleStatus();
}
