import type { Metadata } from "next";
import { BridgeScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Bring USDC" };

export default function DeskBridge() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        title="Bring USDC"
        lead="Move USDC from Ethereum, Base, Arbitrum, OP, Arc, Avalanche, Polygon and other chains to your Stellar address with Circle's Cross-Chain Transfer Protocol, then lend it. Circle burns it on the other chain and mints the same amount on Stellar; nothing is wrapped, and Usance never holds it."
        learn="/docs/testnet/bring-usdc"
      />
      <BridgeScreen />
    </div>
  );
}
