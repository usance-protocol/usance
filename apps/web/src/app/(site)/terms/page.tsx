import type { Metadata } from "next";
import { LegalPage, TERMS } from "@/features/legal";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Draft terms for the Usance website and app on Stellar Testnet.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalPage document={TERMS} />;
}
