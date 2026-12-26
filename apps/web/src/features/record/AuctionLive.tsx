"use client";

import { useQuery } from "@tanstack/react-query";
import { Container } from "@/components/ui/Container";
import { AuctionBody, AuctionHero } from "./AuctionView";
import { Freshness } from "./HistoryState";
import { phaseOf, toDetail } from "./map";
import { auctionQuery, currentTo, OPEN_AUCTIONS_EVERY } from "./queries";
import { useNow } from "./useNow";

export function AuctionLive({ id, serverNow }: { id: number; serverNow: number }) {
  const now = useNow(serverNow);
  const query = useQuery({
    ...auctionQuery(id),
    refetchInterval: (state) =>
      state.state.data?.detail.status === "Open" ? OPEN_AUCTIONS_EVERY : false,
  });
  const data = query.data;
  if (data === undefined || data === null) {
    return null;
  }
  const detail = toDetail(data.detail, data.series);
  const auction = { ...detail, phase: phaseOf(detail, now) };
  return (
    <>
      <AuctionHero auction={auction} />
      <AuctionBody auction={auction} />
      <Container className="-mt-16 pb-24">
        <Freshness
          currentTo={currentTo(data.status)}
          every={data.detail.status === "Open" ? "30 seconds" : null}
          failing={query.isRefetchError}
        />
      </Container>
    </>
  );
}
