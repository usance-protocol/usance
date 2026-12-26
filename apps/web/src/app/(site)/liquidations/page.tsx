import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { serverEnv } from "@/config/env";
import { PageJsonLd } from "@/features/landing";
import { RecordHero, SalesBoard, SalesBoardSkeleton } from "@/features/record";

export const metadata: Metadata = {
  title: "Liquidations",
  description:
    "Collateral sales on Usance, read live from Stellar Testnet: whether sales are allowed, every open sale and its falling price, and the sales started on each loan.",
  alternates: { canonical: "/liquidations" },
};

export default function LiquidationsPage() {
  return (
    <>
      <PageJsonLd site={serverEnv().USANCE_SITE_URL} path="/liquidations" name="Liquidations" />
      <RecordHero
        id="liquidations-heading"
        kicker="Liquidations"
        title="When collateral is sold, and for how much."
        lead="If a loan's collateral falls too low, or a loan is not repaid in time, its collateral goes on sale at a price that steps down until someone buys it. The proceeds repay the lenders. Read live from Testnet."
      />
      <Container className="pb-24">
        <Suspense fallback={<SalesBoardSkeleton />}>
          <SalesBoard />
        </Suspense>
      </Container>
    </>
  );
}
