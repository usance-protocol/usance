import { Section } from "@/components/ui/Section";
import { AssetMark, type CollateralTerms } from "@/features/market";

const W = 560;
const H = 240;
const TOP = 24;
const BOTTOM = 196;
const START = 1.12;
const CUT = 0.97;
const STEPS = 9;
const BUY = 6;
const ORACLE = 1;
const LOW = 0.82;
const y = (price: number) => TOP + ((START + 0.04 - price) / (START + 0.04 - LOW)) * (BOTTOM - TOP);
const x = (step: number) => 16 + (step / STEPS) * (W - 120);
const price = (step: number) => START * CUT ** step;

const PATH = [
  `M${x(0)} ${y(price(0))}`,
  ...Array.from({ length: BUY }, (_, i) => `H${x(i + 1)} V${y(price(i + 1))}`),
  `H${x(BUY) + 6}`,
].join(" ");

const SALE = [
  {
    title: "Anyone can start it",
    body: "A loan below its margin, or still unpaid after the repayment window, can be put up for sale by any account. The sale aims to raise the debt plus a 5 % penalty on Testnet.",
  },
  {
    title: "The price falls in steps",
    body: "It starts above the checked price and drops a little at each step until someone buys. The market, not the price feed alone, decides what the collateral is worth.",
  },
  {
    title: "Lenders are paid first",
    body: "The sale pays the debt to the auction's lenders, then the starter's share of the penalty, then the reserve. Collateral left over goes back to the borrower.",
  },
];

const PRICES = [
  {
    title: "A cap: a rising ceiling",
    body: "A price above a slowly rising ceiling is cut to the ceiling, so a sudden jump cannot inflate what can be borrowed.",
  },
  {
    title: "A band: a range around the expected value",
    body: "The published value must sit inside a band around where it should be. Outside it, there is no price until the band is reset in public.",
  },
];

function SaleCurve() {
  return (
    <figure className="flex flex-col gap-4 border border-rule bg-raised p-6 max-sm:hidden">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="font-semibold">A collateral sale</span>
        <span className="mono-87 border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase">
          Illustration
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="The sale price starts above the checked price and falls one step at a time until a buyer accepts it."
      >
        <line
          x1={16}
          x2={W - 104}
          y1={y(ORACLE)}
          y2={y(ORACLE)}
          className="stroke-ink-2"
          strokeDasharray="4 5"
        />
        <text x={W - 96} y={y(ORACLE) + 4} className="fill-ink-2 text-[12px]">
          Checked price
        </text>
        <path d={PATH} fill="none" className="stroke-accent" strokeWidth="2.5" />
        {Array.from({ length: STEPS - BUY }, (_, i) => BUY + 1 + i).map((step) => (
          <line
            key={step}
            x1={x(step - 1)}
            x2={x(step)}
            y1={y(price(step - 1))}
            y2={y(price(step - 1))}
            className="stroke-rule-strong"
            strokeDasharray="2 5"
          />
        ))}
        <rect x={x(BUY) + 6} y={y(price(BUY)) - 6} width="12" height="12" className="fill-accent" />
        <text x={x(BUY) + 26} y={y(price(BUY)) - 12} className="fill-ink text-[12px] font-semibold">
          A buyer accepts
        </text>
        <text x={x(0)} y={y(price(0)) - 10} className="fill-ink-2 text-[12px]">
          Starts above
        </text>
        <line
          x1={16}
          x2={W - 104}
          y1={BOTTOM + 14}
          y2={BOTTOM + 14}
          className="stroke-rule-strong"
        />
        <text x={16} y={BOTTOM + 34} className="fill-ink-2 text-[12px]">
          Time, in steps
        </text>
      </svg>
    </figure>
  );
}

export function Falls({ rows }: { rows: CollateralTerms[] }) {
  return (
    <Section
      id="falls"
      tone="raised"
      label="06 · If collateral falls"
      title="Lenders are covered first."
      lead="Every loan starts with more collateral than it owes. If the collateral loses value, the borrower can add more at any time. If it falls below the margin, it is sold and the lenders are paid first."
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <span className="text-[1.125rem] font-semibold">Margins on Testnet, read live</span>
            <span className="text-ink-2">
              How much each token can borrow, and the line below which it can be sold.
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="border border-rule bg-ground p-5 text-ink-2">
              The markets could not be read just now. The stand-ins can borrow up to 95.23 % and
              CETES up to 83.33 %.
            </p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-rule-strong text-small text-ink-2">
                  <th scope="col" className="py-3 pr-4 font-semibold">
                    Collateral
                  </th>
                  <th scope="col" className="py-3 pr-4 font-semibold whitespace-nowrap">
                    Borrow up to
                  </th>
                  <th scope="col" className="py-3 font-semibold">
                    Sold below
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.code} className="border-b border-rule">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <span className="flex items-center gap-3">
                        <AssetMark code={row.code} size={24} />
                        <span className="font-semibold">{row.code}</span>
                      </span>
                    </th>
                    <td className="tabular py-4 pr-4">{row.borrowUpTo}</td>
                    <td className="tabular py-4">
                      {row.soldBelow}
                      <span className="max-sm:hidden"> of the debt</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">
            CETES is priced by a market feed and can move day to day. The stand-ins follow a
            published test value, so they need a smaller cushion.
          </p>
        </div>
        <SaleCurve />
      </div>

      <ol className="grid grid-cols-1 gap-x-10 border-t border-rule md:grid-cols-3">
        {SALE.map((step, index) => (
          <li key={step.title} className="flex flex-col gap-2 border-b border-rule py-6">
            <span className="mono-87 font-mono text-[11px] tracking-[0.12em] text-ink-2">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="font-semibold">{step.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2 bg-ground p-6">
          <h3 className="text-[1.125rem] font-semibold">How collateral is priced</h3>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">
            Every price passes a guard that takes the middle of fresh, agreeing sources: Reflector,
            Chainlink and RedStone. On Testnet, USDC is bounded by a cap. CETES, priced by one
            Reflector feed, and the stand-ins, priced by a labelled test feed, are bounded by a
            band.
          </p>
        </div>
        {PRICES.map((item) => (
          <div key={item.title} className="flex flex-col gap-2 bg-ground p-6">
            <h3 className="font-semibold">{item.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{item.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
