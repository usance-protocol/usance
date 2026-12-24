import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { CutLink } from "@/components/ui/CutLink";
import { VideoCard } from "@/components/ui/VideoCard";
import { Simulator } from "@/features/auction";
import { FlickeringGrid, STEPS, TermStructure } from "@/features/landing";
import { getMarket } from "@/features/market";
import { SplitHeading } from "@/features/motion";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How a Usance auction sets one fixed rate, how the term runs to maturity, and what happens when collateral falls.",
  alternates: { canonical: "/how-it-works" },
};

const TERM = [
  {
    title: "During the term",
    body: "The borrower's tokenized treasuries stay locked in the contract. The rate cannot change, and no one can call the loan early while the collateral covers its margin.",
  },
  {
    title: "At maturity",
    body: "The borrower repays principal plus simple interest on an actual/360 basis, the repo market's convention. Lenders redeem their claim tokens for the same amount, pro rata.",
  },
  {
    title: "If collateral falls",
    body: "A position below its margin is sold in steps that start above the oracle price and fall until a keeper buys. Lenders are paid first from the sale.",
  },
];

export default async function HowItWorks() {
  const market = await getMarket();
  return (
    <>
      <section aria-labelledby="hiw-heading" className="relative isolate overflow-hidden bg-ground">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_70%_45%,black_15%,transparent_70%)]"
        >
          <FlickeringGrid />
        </div>
        <Container className="grid grid-cols-1 gap-14 pt-[clamp(4rem,10vh,7rem)] pb-[clamp(4rem,8vw,6rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
          <div className="flex flex-col gap-8">
            <p className="text-[0.9375rem] font-medium text-link">How it works</p>
            <SplitHeading
              id="hiw-heading"
              as="h1"
              immediate
              className="display-1 max-w-[16ch] text-[clamp(2.6rem,4.6vw,4.4rem)]"
              parts={[{ text: "One auction. One rate. One term." }]}
            />
            <p className="max-w-[38rem] text-[1.1875rem] leading-[1.6] text-ink-2">
              Usance lends USDC against tokenized treasuries on Stellar. Each loan starts in a
              sealed-bid auction, runs at a fixed rate for a fixed term, and ends at maturity. This
              page walks through every step.
            </p>
          </div>
          <div className="max-sm:hidden">
            <TermStructure tenors={market.tenors} everyHours={market.nextAuction.everyHours} />
          </div>
        </Container>
      </section>

      <section aria-labelledby="auction-heading" className="border-t border-rule bg-ground">
        <Container className="grid grid-cols-1 gap-12 py-[clamp(5rem,10vw,8rem)] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
          <h2 id="auction-heading" className="display-2 lg:sticky lg:top-28 lg:self-start">
            The auction
          </h2>
          <ol className="border-t border-rule">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="grid grid-cols-1 gap-3 border-b border-rule py-8 sm:grid-cols-[4rem_minmax(0,1fr)]"
              >
                <span className="mono-87 pt-2 font-mono text-[11px] tracking-[0.12em] text-ink-3">
                  {step.n}
                </span>
                <div className="flex flex-col gap-3">
                  <h3 className="text-[1.75rem] font-[480] tracking-[-0.02em] [font-stretch:112%]">
                    {step.title}
                  </h3>
                  <p className="max-w-[36rem] text-[1.0625rem] leading-[1.65] text-ink-2">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="console-heading" className="bg-raised">
        <Container className="flex flex-col gap-10 py-[clamp(5rem,10vw,8rem)]">
          <div className="flex max-w-[40rem] flex-col gap-5">
            <h2 id="console-heading" className="display-2">
              Try the clearing.
            </h2>
            <p className="text-[1.0625rem] leading-[1.65] text-ink-2">
              Borrowers set the most they will pay, lenders the least they will take. Move a limit
              and watch the rate move. This runs the auction contract&apos;s clearing rule, tested
              against the contract&apos;s own cases.
            </p>
          </div>
          <Simulator />
        </Container>
      </section>

      <section aria-labelledby="term-heading" className="bg-ground">
        <Container className="grid grid-cols-1 gap-12 py-[clamp(5rem,10vw,8rem)] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
          <h2 id="term-heading" className="display-2 lg:sticky lg:top-28 lg:self-start">
            The term
          </h2>
          <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
            {TERM.map((item) => (
              <div key={item.title} className="flex flex-col gap-3 bg-ground p-7">
                <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{item.title}</h3>
                <p className="text-ink-2">{item.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section
        id="videos"
        aria-labelledby="videos-heading"
        className="scroll-mt-24 border-t border-rule bg-ground"
      >
        <Container className="flex flex-col gap-10 py-[clamp(5rem,10vw,8rem)]">
          <div className="flex max-w-[40rem] flex-col gap-5">
            <h2 id="videos-heading" className="display-2">
              Watch it end to end.
            </h2>
            <p className="text-[1.0625rem] leading-[1.65] text-ink-2">
              Two short videos cover the same ground as this page: a plain explainer, and a
              technical walkthrough with sources cited.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <VideoCard
              videoId="qqXx-rpBMJA"
              kind="Explainer"
              title="How Usance works"
              summary="A borrower and a lender: sealed bids, one rate, the term and the safeguards."
              length="2:41"
            />
            <VideoCard
              videoId="YUA5L8NwBkI"
              kind="Technical overview"
              title="Usance under the hood"
              summary="Contracts, services, clearing, settlement and the standards behind each."
              length="4:59"
            />
          </div>
          <div className="flex flex-wrap gap-3 pt-6">
            <CutLink href="/#markets">Explore the markets</CutLink>
            <CutLink href="/status" tone="outline" arrow={false}>
              Contracts and status
            </CutLink>
          </div>
        </Container>
      </section>
    </>
  );
}
