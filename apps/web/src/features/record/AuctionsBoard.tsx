import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { connection } from "next/server";
import { getQueryClient } from "@/lib/queryClient";
import { AuctionsLive } from "./AuctionsLive";
import { HistoryUnavailable } from "./HistoryState";
import { SkeletonRows, SkeletonVitals } from "./parts";
import { auctionsQuery, fetchedAt } from "./queries";

export function AuctionsBoardSkeleton() {
  return (
    <div className="flex flex-col gap-20" aria-busy="true" aria-label="Reading auctions">
      <SkeletonVitals />
      <SkeletonRows rows={6} />
    </div>
  );
}

export async function AuctionsBoard() {
  await connection();
  const client = getQueryClient();
  try {
    await client.fetchQuery(auctionsQuery);
  } catch (error) {
    console.error("the auctions could not be read from the history API", error);
    return <HistoryUnavailable what="The auctions" />;
  }
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <AuctionsLive serverNow={fetchedAt(client, auctionsQuery.queryKey)} />
    </HydrationBoundary>
  );
}
