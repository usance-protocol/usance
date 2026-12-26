import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { serverEnv } from "@/config/env";
import { TESTNET } from "@/config/testnet";
import { Simulator } from "@/features/auction";
import { Clearing, Falls, HowHero, Market, Sealed, Term, Videos } from "@/features/how-it-works";
import {
  Anatomy,
  borrowerDebt,
  borrowerFee,
  EXAMPLE_RATE_BP,
  Faq,
  FinalCta,
  FlickeringGrid,
  HOW_QUESTIONS,
  lenderFace,
  PageJsonLd,
  TermRateChart,
  TermStructure,
} from "@/features/landing";
import { emptyTenors, termsByCollateral } from "@/features/market";
import { getMarket } from "@/features/market/server";

export const metadata: Metadata = {
  title: "How the auction works",
  description:
    "How a Usance loan runs from a sealed bid to the last payment: the market, the auction, clearing at one rate, the fixed term, collateral sales and the public term rate.",
  alternates: { canonical: "/how-it-works" },
};

const UNIT = BigInt(10_000_000);
const PRINCIPAL = BigInt(360_000) * UNIT;
const TERM_DAYS = 91;
const FEE_BP = 30;

const LOAN = {
  principal: PRINCIPAL,
  termDays: TERM_DAYS,
  rateBp: EXAMPLE_RATE_BP,
  feeBp: FEE_BP,
  fee: borrowerFee(PRINCIPAL, FEE_BP, TERM_DAYS),
  repay: borrowerDebt(PRINCIPAL, EXAMPLE_RATE_BP, TERM_DAYS),
  face: lenderFace(PRINCIPAL, EXAMPLE_RATE_BP, TERM_DAYS),
};

const PROMISES = [
  { title: "One rate", body: "Everyone matched in an auction gets the same rate." },
  { title: "Fixed to the end", body: "It cannot change while the loan runs." },
  {
    title: "Run by contracts",
    body: "Anyone can clear, settle and redeem. No operator is needed.",
  },
];

export default async function HowItWorks() {
  const result = await getMarket();
  const tenors = result.ok ? result.market.tenors : emptyTenors(TESTNET.terms);
  return (
    <>
      <PageJsonLd
        site={serverEnv().USANCE_SITE_URL}
        path="/how-it-works"
        name="How the auction works"
        questions={HOW_QUESTIONS}
      />
      <HowHero
        backdrop={<FlickeringGrid />}
        figure={<TermStructure tenors={tenors} next={result.ok ? result.market.next : null} />}
      />
      <Market />
      <Section
        id="auction"
        tone="dark"
        label="02 · The auction"
        title="Four steps, run in the open."
        lead="Bids go in sealed, open together, clear at one rate and settle. Scroll to watch an example auction run each step."
      >
        <Anatomy />
      </Section>
      <Sealed />
      <Clearing>
        <Simulator />
      </Clearing>
      <Term loan={LOAN} />
      <Falls rows={result.ok ? termsByCollateral(result.market.markets) : []} />
      <Section
        id="term-rate"
        label="07 · The term rate"
        title="Every auction feeds a public rate."
        lead="After each auction the rate feed records its rate and volume. For each loan length it publishes the volume-weighted median of recent auctions, the method behind SOFR. Each auction's weight is capped, and no rate is published until enough auctions and volume have traded."
      >
        <TermRateChart tenors={tenors} />
      </Section>
      <Videos />
      <Section
        id="questions"
        label="Questions"
        title="What people ask about the auction."
        lead="Short answers on rates, bids, repaying and getting out early."
      >
        <Faq only={HOW_QUESTIONS} />
      </Section>
      <FinalCta
        title="Bid once."
        muted="Know the rate to the last day."
        lead="Try a full loan on Stellar Testnet with free test funds, or read every rule in the whitepaper."
        primary={{ href: "/desk/testnet", label: "Get free test funds" }}
        secondary={{ href: "/whitepaper", label: "Read the whitepaper" }}
        promises={PROMISES}
      />
    </>
  );
}
