import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { serverEnv } from "@/config/env";
import { Faq, FinalCta, PageJsonLd, SECURITY_QUESTIONS } from "@/features/landing";
import { CannotStop, Governance, Keys, SecurityHero, StillOpen, Tested } from "@/features/security";

export const metadata: Metadata = {
  title: "Security",
  description:
    "Who holds the money, what can never be paused, how changes wait in public, what has been tested and what is still open. Usance on Stellar Testnet.",
  alternates: { canonical: "/security" },
};

const PROMISES = [
  { title: "No upgrades", body: "The code that runs is the code that was deployed." },
  { title: "Changes wait", body: "Every change sits in a public delay the guardian can cancel." },
  { title: "Exits stay open", body: "Repay, refund, redeem and withdraw are never paused." },
];

export default function SecurityPage() {
  return (
    <>
      <PageJsonLd
        site={serverEnv().USANCE_SITE_URL}
        path="/security"
        name="Security"
        questions={SECURITY_QUESTIONS}
      />
      <SecurityHero />
      <CannotStop />
      <Governance />
      <Tested />
      <StillOpen />
      <Keys />
      <Section
        id="questions"
        label="Questions"
        title="What people ask about safety."
        lead="Who holds the funds, who can change the rules, and what happens when something goes wrong."
      >
        <Faq only={SECURITY_QUESTIONS} />
      </Section>
      <FinalCta
        title="Check every claim."
        muted="Then try it with test funds."
        lead="Read the contracts' state on the status page, the rules in the docs, or run a whole loan on Stellar Testnet."
        primary={{ href: "/live", label: "See what is live" }}
        secondary={{ href: "/docs/security/governance", label: "Read the security docs" }}
        promises={PROMISES}
      />
    </>
  );
}
