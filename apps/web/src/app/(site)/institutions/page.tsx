import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { Audiences, Controls, Gap, InstitutionsHero, Listing } from "@/features/institutions";
import { serverEnv } from "@/config/env";
import { Assets, Faq, FinalCta, INSTITUTION_QUESTIONS, PageJsonLd } from "@/features/landing";
import { termsByCollateral } from "@/features/market";
import { getMarket } from "@/features/market/server";

export const metadata: Metadata = {
  title: "Issuers and institutions",
  description:
    "Fixed-rate USDC repo against tokenized government bonds and funds on Stellar, with issuer controls kept: approval, freeze, clawback and value-based pricing.",
  alternates: { canonical: "/institutions" },
};

const PROMISES = [
  {
    title: "Controls kept",
    body: "Approval, freeze and clawback work the whole time.",
  },
  {
    title: "Priced by value",
    body: "Your published value inside a band, never a thin exchange.",
  },
  {
    title: "No one holds the funds",
    body: "The contracts do, and the admin cannot move them.",
  },
];

export default async function Institutions() {
  const result = await getMarket();
  const rows = result.ok ? termsByCollateral(result.market.markets) : [];
  return (
    <>
      <PageJsonLd
        site={serverEnv().USANCE_SITE_URL}
        path="/institutions"
        name="Issuers and institutions"
        questions={INSTITUTION_QUESTIONS}
      />
      <InstitutionsHero rows={rows} />
      <Gap />
      <Audiences />
      <Controls />
      <Listing>
        <Assets />
      </Listing>
      <Section
        id="questions"
        label="Questions"
        title="What institutions ask first."
        lead="Who holds the assets, who can change the rules, and what has to be true before a real token is listed."
        tone="raised"
      >
        <Faq only={INSTITUTION_QUESTIONS} />
      </Section>
      <FinalCta
        title="Bring your token."
        muted="Keep your controls."
        lead="Read how the market works end to end, and see the stand-ins for USDY, BENJI and USDM1 running on Stellar Testnet."
        primary={{ href: "/whitepaper", label: "Read the whitepaper" }}
        secondary={{ href: "/docs", label: "Read the docs" }}
        promises={PROMISES}
      />
    </>
  );
}
