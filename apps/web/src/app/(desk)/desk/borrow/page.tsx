import type { Metadata } from "next";
import { AuctionsToEnter, PageHead, SideOverview } from "@/features/desk";

export const metadata: Metadata = { title: "Borrow USDC" };

export default function DeskBorrow() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/margin"
        title="Borrow USDC against your collateral"
        lead="Lock tokenised bills or bonds, seal the highest rate you would pay, and receive USDC at the one clearing rate for a fixed term."
      />
      <SideOverview side="borrow" />
      <section aria-labelledby="open-heading" className="flex flex-col gap-4">
        <h2 id="open-heading" className="text-[1.25rem] font-semibold tracking-[-0.01em]">
          Auctions taking orders
        </h2>
        <AuctionsToEnter side="borrow" />
      </section>
    </div>
  );
}
