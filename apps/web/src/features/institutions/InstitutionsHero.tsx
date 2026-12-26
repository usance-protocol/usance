import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import type { CollateralTerms } from "@/features/market";
import { SplitHeading } from "@/features/motion";
import { TermSheet } from "./TermSheet";

export function InstitutionsHero({ rows }: { rows: CollateralTerms[] }) {
  return (
    <section aria-labelledby="institutions-heading" className="bg-ground">
      <Container className="grid grid-cols-1 gap-14 pt-[clamp(3.5rem,9vh,6.5rem)] pb-[clamp(4rem,10vh,7rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-center lg:gap-[clamp(3rem,6vw,6rem)]">
        <div className="flex flex-col gap-8">
          <p className="mono-87 inline-flex w-fit items-center gap-2 border border-rule-strong px-3 py-1.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
            <span aria-hidden="true" className="size-1.5 bg-accent" />
            For issuers and institutions
          </p>
          <SplitHeading
            id="institutions-heading"
            as="h1"
            immediate
            stretch
            lines
            className="display-1 text-[clamp(2.6rem,4.8vw,4.6rem)]"
            mutedClassName="text-link"
            parts={[
              { text: "Repo for", line: 0 },
              { text: "tokenized bonds,", line: 1 },
              { text: "on Stellar.", line: 2, muted: true },
            ]}
          />
          <p className="max-w-[31rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            Borrow USDC against tokenized government bonds and funds for 7, 28 or 91 days at a rate
            set in a public auction, or lend USDC at that rate. Your issuer controls keep working
            the whole time.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/whitepaper" arrow>
              Read the whitepaper
            </ButtonLink>
            <ButtonLink href="#listing" tone="outline">
              How a token is listed
            </ButtonLink>
          </div>
        </div>
        <TermSheet rows={rows} />
      </Container>
    </section>
  );
}
