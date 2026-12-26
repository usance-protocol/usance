import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Container } from "@/components/ui/Container";
import { getQueryClient } from "@/lib/queryClient";
import { AuctionLive } from "./AuctionLive";
import { HistoryUnavailable } from "./HistoryState";
import { auctionQuery, type AuctionData, fetchedAt } from "./queries";

export async function AuctionSection({ id }: { id: number }) {
  await connection();
  const client = getQueryClient();
  let data: AuctionData | null;
  try {
    data = await client.fetchQuery(auctionQuery(id));
  } catch (error) {
    console.error(`auction ${id} could not be read from the history API`, error);
    return (
      <Container className="py-24">
        <HistoryUnavailable what={`Auction ${id}`} />
      </Container>
    );
  }
  if (data === null) notFound();
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <AuctionLive id={id} serverNow={fetchedAt(client, auctionQuery(id).queryKey)} />
    </HydrationBoundary>
  );
}
