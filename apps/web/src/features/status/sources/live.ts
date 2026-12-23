import { auction } from "@usance/sdk";
import { z } from "zod";
import type { ContractEntry, ProtocolStatus } from "../types";
import { ROLE_ORDER } from "../types";

const apiStatus = z.object({
  network: z.string().nullable(),
  contracts: z.record(z.string(), z.string()),
  nextLedger: z.number().nullable(),
});

export async function liveStatus(apiUrl: string, rpcUrl: string): Promise<ProtocolStatus> {
  const response = await fetch(new URL("/v1/status", apiUrl), {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`the API answered ${response.status} for /v1/status`);
  const status = apiStatus.parse(await response.json());
  if (status.network === null) throw new Error("the indexer has no deployment recorded yet");

  const contracts: ContractEntry[] = ROLE_ORDER.flatMap((role) => {
    const id = status.contracts[role];
    return id === undefined ? [] : [{ role, id }];
  });
  const auctionId = status.contracts.auction;
  if (auctionId === undefined) throw new Error("the API lists no auction contract");

  const client = new auction.Client({
    contractId: auctionId,
    rpcUrl,
    networkPassphrase: status.network,
  });
  const paused = await client.paused();
  const latestLedger = paused.simulation?.latestLedger;
  if (latestLedger === undefined) throw new Error("the RPC returned no ledger with the simulation");

  return {
    source: "live",
    networkPassphrase: status.network,
    contracts,
    latestLedger,
    indexedThrough: status.nextLedger === null ? null : status.nextLedger - 1,
    marketPaused: paused.result,
  };
}
