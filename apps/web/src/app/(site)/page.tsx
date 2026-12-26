import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { serverEnv } from "@/config/env";
import {
  BuildersBand,
  Faq,
  FinalCta,
  Hero,
  HOME_QUESTIONS,
  LoanFlow,
  LandingJsonLd,
  Markets,
  Safeguards,
  Sides,
  Ticker,
  WhatIsUsance,
} from "@/features/landing";
import { emptyTenors, MarketUnavailable } from "@/features/market";
import { TESTNET } from "@/config/testnet";
import { getStellarAssets, getMarket } from "@/features/market/server";
import { avatarUri } from "@/features/landing/server";
import { SplitHeading } from "@/features/motion";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [result, stellar] = await Promise.all([getMarket(), getStellarAssets()]);
  const tenors = result.ok ? result.market.tenors : emptyTenors(TESTNET.terms);
  return (
    <>
      <LandingJsonLd site={serverEnv().USANCE_SITE_URL} />
      <Hero next={result.ok ? result.market.next : null} />
      <Ticker stellar={stellar} />

      <Section
        id="what"
        label="What is Usance?"
        title="A repo market, run by contracts."
        lead="Usance lends USDC against tokenized government bonds on Stellar. Instead of a rate that moves every minute, an auction sets one fixed rate for each loan, and the contracts carry it to the last day."
      >
        <WhatIsUsance />
      </Section>

      <Section
        id="flow"
        layout="centered"
        label="How a loan comes together"
        title="Bid. Match. Repay."
        lead="Lenders and borrowers bid in private. Usance opens every bid at once, sets one rate for everyone matched, starts the loans and settles them on the last day."
      >
        <LoanFlow
          avatars={Object.fromEntries(
            [
              "Amara",
              "Diego",
              "Mei",
              "Tunde",
              "Sofia",
              "Kwame",
              "Lucia",
              "Arjun",
              "Elena",
              "Femi",
            ].map((seed) => [seed, avatarUri(seed)])
          )}
        />
      </Section>

      <Section
        id="markets"
        tone="raised"
        label="Markets"
        title="One rate per loan length, set in public."
        lead="Loans run for 7, 28 or 91 days against four collaterals. The 7-day term is auctioned every day and the 28 and 91-day terms every week, and the rate an auction finds holds for everyone matched until the loan ends."
      >
        {result.ok ? <Markets market={result.market} /> : <MarketUnavailable />}
      </Section>

      <Section
        id="sides"
        label="Borrowers and lenders"
        title="Both sides know the number on day zero."
        lead="Borrowers know what they will repay; lenders know what they will earn. Lenders can also keep cash in the lend vault, earning Blend's rate until an order is placed, and seal a rate that anyone can reveal on time, so they never have to come back."
      >
        <Sides tenors={tenors} markets={result.ok ? result.market.markets : []} />
      </Section>

      <Section
        id="builders"
        tone="dark"
        label="For builders"
        title="A benchmark any contract can read."
        lead="After every auction the rate feed records the result. For each loan length it publishes the volume-weighted median of recent auctions, the method behind SOFR, readable on chain by any app or contract."
      >
        <BuildersBand />
      </Section>

      <Section
        id="safeguards"
        label="Security"
        title="Security built into every loan."
        lead="Usance protects both sides at every step: before the rate is set, while the loan runs, and if anything goes wrong."
      >
        <Safeguards />
      </Section>

      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-24 bg-ground">
        <Container className="grid grid-cols-1 gap-12 py-[clamp(6rem,12vw,10rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
            <p className="text-[0.9375rem] font-medium text-link">Questions</p>
            <SplitHeading
              id="faq-heading"
              className="display-2"
              parts={[{ text: "Before you bid." }]}
            />
            <p className="max-w-[22rem] text-ink-2">
              Straight answers to what borrowers and lenders ask first.
            </p>
            <div className="mt-4 flex flex-col border border-rule bg-raised">
              <span className="border-b border-rule px-5 py-4 text-small font-semibold">
                Still curious?
              </span>
              {[
                {
                  href: "/how-it-works",
                  label: "How it works",
                  note: "Every step, in plain words",
                },
                {
                  href: "/how-it-works#videos",
                  label: "Video guides",
                  note: "A three-minute explainer",
                },
                {
                  href: "/docs",
                  label: "Documentation",
                  note: "Every mechanism, from the whitepaper",
                },
                {
                  href: "/desk/testnet",
                  label: "Testnet guide",
                  note: "Free test funds, five minutes",
                },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center justify-between gap-4 border-b border-rule px-5 py-4 last:border-b-0 hover:bg-ground"
                >
                  <span className="flex flex-col">
                    <span className="font-semibold">{link.label}</span>
                    <span className="text-small text-ink-2">{link.note}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-link"
                  >
                    →
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <Faq only={HOME_QUESTIONS} />
        </Container>
      </section>

      <FinalCta />
    </>
  );
}
