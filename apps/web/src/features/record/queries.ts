import type { AuctionDetail, AuctionSummary, Sale, Series, Status } from "@usance/api-schema";
import type { QueryClient } from "@tanstack/react-query";
import { historyApi } from "@/lib/history";

export const OPEN_AUCTIONS_EVERY = 30_000;
export const OPEN_SALES_EVERY = 15_000;

export interface AuctionsData {
  auctions: AuctionSummary[];
  status: Status;
}

export interface AuctionData {
  detail: AuctionDetail;
  series: Series | null;
  status: Status;
}

export interface SalesData {
  sales: Sale[];
  cleared: AuctionSummary[];
  series: Series[];
  status: Status;
}

export const auctionsQuery = {
  queryKey: ["auctions"] as const,
  queryFn: async (): Promise<AuctionsData> => {
    const [auctions, status] = await Promise.all([historyApi.auctions(), historyApi.status()]);
    return { auctions, status };
  },
};

export function auctionQuery(id: number) {
  return {
    queryKey: ["auction", id] as const,
    queryFn: async (): Promise<AuctionData | null> => {
      const [detail, status] = await Promise.all([historyApi.auction(id), historyApi.status()]);
      if (detail === null) return null;
      const series = detail.status === "Cleared" ? await historyApi.series(id) : null;
      return { detail, series, status };
    },
  };
}

export const salesQuery = {
  queryKey: ["sales"] as const,
  queryFn: async (): Promise<SalesData> => {
    const [sales, auctions, status] = await Promise.all([
      historyApi.sales(),
      historyApi.auctions(),
      historyApi.status(),
    ]);
    const cleared = auctions.filter((item) => item.status === "Cleared");
    const found = await Promise.all(cleared.map((item) => historyApi.series(item.id)));
    return { sales, cleared, series: found.filter((item) => item !== null), status };
  },
};

export function currentTo(status: Status): number | null {
  return status.nextLedger === null ? null : status.nextLedger - 1;
}

export function fetchedAt(client: QueryClient, queryKey: readonly unknown[]): number {
  const at = client.getQueryState(queryKey)?.dataUpdatedAt;
  if (at === undefined || at === 0)
    throw new Error(`${JSON.stringify(queryKey)} was never fetched`);
  return Math.floor(at / 1000);
}
