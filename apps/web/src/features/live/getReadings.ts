import { connection } from "next/server";
import { serverEnv } from "@/config/env";
import { readLive } from "./chain";
import type { LiveReadings } from "./types";

export async function getReadings(): Promise<LiveReadings> {
  await connection();
  return readLive(serverEnv().USANCE_RPC_URL);
}
