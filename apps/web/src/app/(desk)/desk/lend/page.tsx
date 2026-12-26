import type { Metadata } from "next";
import { AuctionsToEnter, PageHead, SideOverview } from "@/features/desk";

export const metadata: Metadata = { title: "Lend USDC" };

export default function DeskLend() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/auction"
        title="Lend USDC at a fixed rate"
        lead="Pick an auction and seal the lowest rate you accept. Matched lenders all earn the clearing rate and hold claims repaid at face value on the due date."
      />
      <SideOverview side="lend" />
      <section aria-labelledby="open-heading" className="flex flex-col gap-4">
        <h2 id="open-heading" className="text-[1.25rem] font-semibold tracking-[-0.01em]">
          Auctions taking orders
        </h2>
        <AuctionsToEnter side="lend" />
      </section>
    </div>
  );
}
