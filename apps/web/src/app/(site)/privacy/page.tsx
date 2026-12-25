import type { Metadata } from "next";
import { LegalPage, PRIVACY } from "@/features/legal";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "What the Usance website collects and why. Draft.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalPage document={PRIVACY} />;
}
