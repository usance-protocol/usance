import type { Metadata } from "next";
import { HistoryScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Auction history" };

export default function DeskHistory() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/auction"
        title="Auction history"
        lead="Every auction on the contract, open and past: its market, status, clearing rate and the USDC it matched. Read live from the history API."
      />
      <HistoryScreen />
    </div>
  );
}
