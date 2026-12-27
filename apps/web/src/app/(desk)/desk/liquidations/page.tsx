import type { Metadata } from "next";
import { LiquidationsScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Liquidations" };

export default function DeskLiquidations() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/liquidation"
        title="Liquidations"
        lead="Whether collateral sales are allowed, every sale with its falling price, and what the sales recovered for lenders."
      />
      <LiquidationsScreen />
    </div>
  );
}
