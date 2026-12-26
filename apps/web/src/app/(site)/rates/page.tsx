import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { serverEnv } from "@/config/env";
import { PageJsonLd } from "@/features/landing";
import { RatesBoard, RatesBoardSkeleton, RecordHero } from "@/features/record";

export const metadata: Metadata = {
  title: "Term rates",
  description:
    "The fixed rates Usance auctions clear at for 7, 28 and 91 days, and the term rate the rate feed publishes from them, read live from Stellar Testnet.",
  alternates: { canonical: "/rates" },
};

export default function RatesPage() {
  return (
    <>
      <PageJsonLd site={serverEnv().USANCE_SITE_URL} path="/rates" name="Term rates" />
      <RecordHero
        id="rates-heading"
        kicker="Rates"
        title="What a loan costs, by length."
        lead="Each auction clears at one fixed rate. The rate feed turns recent clearing rates into one public term rate for each length, which any app on Stellar can read. Read live from Testnet."
      />
      <Container className="pb-24">
        <Suspense fallback={<RatesBoardSkeleton />}>
          <RatesBoard />
        </Suspense>
      </Container>
    </>
  );
}
