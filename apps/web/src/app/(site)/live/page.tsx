import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { serverEnv } from "@/config/env";
import { PageJsonLd } from "@/features/landing";
import { Ledger, LiveHero, Readings, ReadingsSkeleton } from "@/features/live";

export const metadata: Metadata = {
  title: "What is live",
  description:
    "Usance on Stellar Testnet, read live: whether auctions, the vault and collateral sales are open, each collateral's price, every contract, and what is built but not yet running.",
  alternates: { canonical: "/live" },
};

export default function LivePage() {
  return (
    <>
      <PageJsonLd site={serverEnv().USANCE_SITE_URL} path="/live" name="What is live" />
      <LiveHero />
      <Container className="pb-24">
        <Suspense fallback={<ReadingsSkeleton />}>
          <Readings />
        </Suspense>
      </Container>
      <Ledger />
    </>
  );
}
