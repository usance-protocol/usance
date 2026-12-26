import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { SplitHeading } from "@/features/motion";

const CHAPTERS = [
  { id: "market", title: "The market" },
  { id: "auction", title: "The auction" },
  { id: "sealed", title: "Sealed bids" },
  { id: "clearing", title: "Clearing" },
  { id: "term", title: "The term" },
  { id: "falls", title: "If collateral falls" },
  { id: "term-rate", title: "The term rate" },
];

export function HowHero({ backdrop, figure }: { backdrop: ReactNode; figure: ReactNode }) {
  return (
    <section aria-labelledby="hiw-heading" className="relative isolate overflow-hidden bg-ground">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_70%_45%,black_15%,transparent_70%)]"
      >
        {backdrop}
      </div>
      <Container className="flex flex-col gap-16 pt-[clamp(4rem,10vh,7rem)] pb-0">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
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
              Usance lends USDC against tokenized government bonds and funds on Stellar. Each loan
              starts in a sealed-bid auction, runs at one fixed rate for a fixed term, and ends on a
              known day. This page follows a loan from the first bid to the last payment.
            </p>
          </div>
          <div className="max-sm:hidden">{figure}</div>
        </div>
        <nav aria-label="On this page" className="border-t border-rule">
          <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
            {CHAPTERS.map((chapter, index) => (
              <li key={chapter.id} className="border-b border-rule lg:border-b-0">
                <a
                  href={`#${chapter.id}`}
                  className="group flex h-full flex-col gap-2 py-4 pr-4 transition-colors hover:text-link"
                >
                  <span className="mono-87 font-mono text-[11px] tracking-[0.12em] text-ink-2">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="text-[0.9375rem] font-semibold underline-offset-4 group-hover:underline">
                    {chapter.title}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </Container>
    </section>
  );
}
