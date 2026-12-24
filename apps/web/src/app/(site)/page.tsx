import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { serverEnv } from "@/config/env";
import {
  Anatomy,
  Assets,
  Faq,
  FinalCta,
  Hero,
  LoanFlow,
  LandingJsonLd,
  Markets,
  Safeguards,
  Sides,
  TermRateChart,
  Ticker,
} from "@/features/landing";
import { getMarket } from "@/features/market";
import { getStellarAssets } from "@/features/market/server";
import { avatarUri } from "@/features/landing/server";
import { SplitHeading } from "@/features/motion";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [market, stellar] = await Promise.all([getMarket(), getStellarAssets()]);
  return (
    <>
      <LandingJsonLd site={serverEnv().USANCE_SITE_URL} />
      <Hero />
      <Ticker stellar={stellar} />

      <Section
        id="flow"
        layout="centered"
        label="How a loan comes together"
        title="Many bids in. One rate out."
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
        lead="Loans run for 7, 30 or 90 days. Each length has its own auctions on a schedule, and the rate an auction finds holds for everyone matched until the loan ends."
      >
        <Markets market={market} />
      </Section>

      <Section
        id="assets"
        label="Assets"
        title="Government bonds in. USDC out."
        lead="Today Usance runs one market on Testnet: CETES against USDC. Next it opens to tokenized government bonds and funds from issuers already on Stellar, each priced by independent feeds and identified by contract address, never by name."
      >
        <Assets />
      </Section>

      <section
        id="anatomy"
        aria-labelledby="anatomy-heading"
        className="scroll-mt-24 bg-[#121319] text-stone"
      >
        <Container className="flex flex-col gap-8 pt-[clamp(6rem,12vw,10rem)]">
          <p className="text-[0.9375rem] font-medium text-cobalt-soft">How a rate is set</p>
          <SplitHeading
            id="anatomy-heading"
            className="display-2 max-w-[20ch]"
            parts={[{ text: "Sealed while bidding is open. One rate when it closes." }]}
          />
        </Container>
        <Container>
          <Anatomy />
        </Container>
      </section>

      <Section
        id="sides"
        label="Borrowers and lenders"
        title="Both sides know the number on day zero."
      >
        <Sides tenors={market.tenors} />
      </Section>

      <Section
        id="term-rate"
        tone="raised"
        label="The term rate"
        title="A reference rate anyone can read."
        lead="Every auction records its rate in public. Usance turns them into one benchmark per loan length, the middle rate weighted by size, the same method the New York Fed uses for the U.S. dollar benchmark SOFR. Any protocol or wallet can read it on chain."
      >
        <TermRateChart tenors={market.tenors} />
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
          <Faq />
        </Container>
      </section>

      <FinalCta tenor={market.tenors[market.tenors.length - 1] ?? market.tenors[0]} />
    </>
  );
}
