import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { MARK_PATH, MARK_SQUARE } from "@/components/ui/logo";
import { SplitHeading } from "@/features/motion";

const GRID = Array.from({ length: 17 }, (_, i) => i * 3);

function MarkDiagram() {
  return (
    <figure className="flex flex-col gap-4 border border-rule bg-raised p-6 sm:p-8">
      <svg
        viewBox="-6 -6 60 66"
        className="w-full"
        role="img"
        aria-label="The mark on its 48 unit grid: a square with a cut from the left edge at 15 to 21 units, stopping at 33, where a Cobalt square marks maturity."
      >
        {GRID.map((at) => (
          <g key={at} className="stroke-rule" strokeWidth="0.1">
            <line x1={at} x2={at} y1={0} y2={48} />
            <line x1={0} x2={48} y1={at} y2={at} />
          </g>
        ))}
        <path d={MARK_PATH} className="fill-ink" />
        <rect
          x={MARK_SQUARE.x}
          y={MARK_SQUARE.y}
          width={MARK_SQUARE.size}
          height={MARK_SQUARE.size}
          className="fill-cobalt"
        />
        <g className="fill-ink-2 text-[2.2px]">
          <text x={0} y={53}>
            0
          </text>
          <text x={31.6} y={53}>
            33
          </text>
          <text x={45.4} y={53}>
            48
          </text>
          <text x={-5} y={16}>
            15
          </text>
          <text x={-5} y={22}>
            21
          </text>
        </g>
        <line x1={0} x2={33} y1={56} y2={56} className="stroke-ink-2" strokeWidth="0.25" />
        <text x={0} y={59.6} className="fill-ink-2 text-[2.2px]">
          The term runs
        </text>
        <text x={33} y={59.6} className="fill-link text-[2.2px] font-semibold">
          Maturity
        </text>
      </svg>
      <figcaption className="text-small text-ink-2">
        Every edge is a multiple of 3, so the mark stays sharp at 16, 24, 32 and 48 px.
      </figcaption>
    </figure>
  );
}

export function BrandHero() {
  return (
    <section aria-labelledby="brand-heading" className="bg-ground">
      <Container className="grid grid-cols-1 gap-14 pt-[clamp(4rem,10vh,7rem)] pb-[clamp(4rem,8vw,6rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
        <div className="flex flex-col gap-8">
          <p className="text-[0.9375rem] font-medium text-link">Brand kit</p>
          <SplitHeading
            id="brand-heading"
            as="h1"
            immediate
            className="display-1 max-w-[14ch] text-[clamp(2.6rem,4.6vw,4.4rem)]"
            parts={[{ text: "A term with a fixed end." }]}
          />
          <p className="max-w-[38rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            In trade finance, usance is the time allowed to pay a bill. The square is the agreement,
            the cut opening at its edge is the loan starting, and the Cobalt square is maturity,
            known before the term begins.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="#logos" arrow>
              Download the logos
            </ButtonLink>
            <ButtonLink href="#rules" tone="outline">
              How to use them
            </ButtonLink>
          </div>
        </div>
        <MarkDiagram />
      </Container>
    </section>
  );
}
