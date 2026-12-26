import type { Metadata } from "next";
import { MarketActivityScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Market activity" };

export default function DeskMarket() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/auction"
        title="Market activity"
        lead="Everything happening on Usance as it lands on Stellar Testnet: sealed orders, reveals, clearings, settlements, refunds and collateral sales. Refreshes every 20 seconds."
      />
      <MarketActivityScreen />
    </div>
  );
}
