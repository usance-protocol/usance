import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuctionRecordScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Auction" };

type Props = { params: Promise<{ id: string }> };

async function Screen({ params }: Props) {
  const raw = (await params).id;
  if (!/^(0|[1-9]\d{0,9})$/.test(raw) || Number(raw) > 0xffff_ffff) notFound();
  return <AuctionRecordScreen id={Number(raw)} />;
}

export default function DeskAuctionRecord(props: Props) {
  return (
    <Suspense
      fallback={
        <div className="h-96 bg-sunken" aria-busy="true" aria-label="Loading the auction" />
      }
    >
      <Screen {...props} />
    </Suspense>
  );
}
