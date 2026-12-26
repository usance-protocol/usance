import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { serverEnv } from "@/config/env";
import { PageJsonLd } from "@/features/landing";
import { AuctionSection, AuctionSkeleton, auctionId, marketName, toRow } from "@/features/record";
import { historyApi } from "@/lib/history";

type Props = { params: Promise<{ id: string }> };

async function idOf(params: Props["params"]): Promise<number> {
  const id = auctionId((await params).id);
  if (id === null) notFound();
  return id;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = await idOf(params);
  const detail = await historyApi.auction(id);
  if (detail === null) notFound();
  const row = toRow(detail);
  return {
    title: `${marketName(row)} auction ${id}`,
    description: `Auction ${id} on Stellar Testnet: a ${row.termDays}-day USDC loan market secured by ${row.collateral.code}, with its timeline, terms, every order and its result.`,
    alternates: { canonical: `/auctions/${id}` },
  };
}

async function Auction({ params }: Props) {
  const id = await idOf(params);
  return (
    <>
      <PageJsonLd
        site={serverEnv().USANCE_SITE_URL}
        path={`/auctions/${id}`}
        name={`Auction ${id}`}
      />
      <AuctionSection id={id} />
    </>
  );
}

export default function AuctionPage({ params }: Props) {
  return (
    <Suspense fallback={<AuctionSkeleton />}>
      <Auction params={params} />
    </Suspense>
  );
}
