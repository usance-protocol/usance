import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { connection } from "next/server";
import { getQueryClient } from "@/lib/queryClient";
import { getBreaker } from "./getRecord";
import { HistoryUnavailable } from "./HistoryState";
import { SkeletonRows, SkeletonVitals } from "./parts";
import { salesQuery, fetchedAt } from "./queries";
import { SalesLive } from "./SalesLive";

export function SalesBoardSkeleton() {
  return (
    <div className="flex flex-col gap-20" aria-busy="true" aria-label="Reading collateral sales">
      <SkeletonVitals />
      <SkeletonRows rows={4} />
    </div>
  );
}

export async function SalesBoard() {
  await connection();
  const client = getQueryClient();
  let breaker: number;
  try {
    [breaker] = await Promise.all([getBreaker(), client.fetchQuery(salesQuery)]);
  } catch (error) {
    console.error("collateral sales could not be read", error);
    return <HistoryUnavailable what="Collateral sales" />;
  }
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <SalesLive breaker={breaker} serverNow={fetchedAt(client, salesQuery.queryKey)} />
    </HydrationBoundary>
  );
}
