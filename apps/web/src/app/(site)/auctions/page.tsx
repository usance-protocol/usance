import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { serverEnv } from "@/config/env";
import { PageJsonLd } from "@/features/landing";
import { AuctionsBoard, AuctionsBoardSkeleton, RecordHero } from "@/features/record";

export const metadata: Metadata = {
  title: "Auctions",
  description:
    "Every Usance auction on Stellar Testnet, read live from the contract: the ones taking orders now, and each past auction's outcome, clearing rate and amount lent.",
  alternates: { canonical: "/auctions" },
};

export default function AuctionsPage() {
  return (
    <>
      <PageJsonLd site={serverEnv().USANCE_SITE_URL} path="/auctions" name="Auctions" />
      <RecordHero
        id="auctions-heading"
        kicker="Auctions"
        title="Every auction, open and past."
        lead="Lenders and borrowers send sealed orders, then reveal them, and one call sets a single rate for everyone. This is every auction on the contract, read live from Stellar Testnet. Nothing here uses real money."
      />
      <Container className="pb-24">
        <Suspense fallback={<AuctionsBoardSkeleton />}>
          <AuctionsBoard />
        </Suspense>
      </Container>
    </>
  );
}
