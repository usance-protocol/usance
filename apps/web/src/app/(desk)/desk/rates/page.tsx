import type { Metadata } from "next";
import { RatesScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Term rates" };

export default function DeskRates() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/term-rate"
        title="Term rates"
        lead="The fixed rate each loan length clears at, and the term rate the rate feed publishes from recent clearings. Read live from Stellar Testnet."
      />
      <RatesScreen />
    </div>
  );
}
