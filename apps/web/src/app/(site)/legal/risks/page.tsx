import type { Metadata } from "next";
import { LegalPage, RISKS } from "@/features/legal";

export const metadata: Metadata = {
  title: "Risk Statement",
  description:
    "What can go wrong when you borrow or lend through Usance: contracts, rates, liquidation, prices, issuers, Blend, governance and keys. Draft, Stellar Testnet.",
  alternates: { canonical: "/legal/risks" },
};

export default function RisksPage() {
  return <LegalPage document={RISKS} />;
}
