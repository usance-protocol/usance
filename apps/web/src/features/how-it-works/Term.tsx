import { Section } from "@/components/ui/Section";
import { percent, usdcUnits } from "@/features/market";

export interface WorkedLoan {
  principal: bigint;
  termDays: number;
  rateBp: number;
  feeBp: number;
  fee: bigint;
  repay: bigint;
  face: bigint;
}

function Stage({
  tag,
  title,
  borrower,
  lender,
}: {
  tag: string;
  title: string;
  borrower: string;
  lender: string;
}) {
  return (
    <li className="grid grid-cols-1 gap-4 border-b border-rule py-7 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
      <div className="flex flex-col gap-2">
        <span className="mono-87 w-fit border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase">
          {tag}
        </span>
        <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{title}</h3>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-small font-semibold text-ink-2 md:hidden">Borrower</span>
        <p className="leading-relaxed">{borrower}</p>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-small font-semibold text-ink-2 md:hidden">Lender</span>
        <p className="leading-relaxed">{lender}</p>
      </div>
    </li>
  );
}

export function Term({ loan }: { loan: WorkedLoan }) {
  const amount = usdcUnits(loan.principal);
  const received = usdcUnits(loan.principal - loan.fee);
  const owed = usdcUnits(loan.repay);
  const face = usdcUnits(loan.face);
  const interest = usdcUnits(loan.repay - loan.principal);
  return (
    <Section
      id="term"
      label="05 · The term"
      title="Fixed from the first day to the last."
      lead={`Follow one loan: ${amount} for ${loan.termDays} days, cleared at ${percent(loan.rateBp).replace(" ", "\u00a0")}. Interest is simple, counted on a 360-day year, the repo market's convention. Every figure below is worked out with the contracts' own rounding.`}
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
        {[
          {
            label: "Borrower receives",
            value: received,
            note: `${amount} less the ${percent(loan.feeBp)} yearly fee`,
          },
          {
            label: "Interest",
            value: interest,
            note: `${percent(loan.rateBp)} × ${loan.termDays} / 360`,
          },
          {
            label: "Borrower repays",
            value: owed,
            note: "Any day up to 24 hours after maturity",
          },
        ].map((cell) => (
          <div key={cell.label} className="flex flex-col gap-2 bg-raised p-6">
            <span className="text-small text-ink-2">{cell.label}</span>
            <span className="tabular text-[1.75rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
              {cell.value}
            </span>
            <span className="tabular text-small text-ink-2">{cell.note}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col">
        <div className="grid grid-cols-1 border-b border-rule-strong pb-3 text-small font-semibold text-ink-2 max-md:hidden md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
          <span>When</span>
          <span>Borrower</span>
          <span>Lender</span>
        </div>
        <ol>
          <Stage
            tag="Day 0"
            title="Settle"
            borrower={`Receives ${received}. The collateral stays locked in the contract, not with Usance.`}
            lender={`Receives claim tokens worth ${face} after maturity. They are SEP-41 tokens and can be sent or sold.`}
          />
          <Stage
            tag="During"
            title="The rate holds"
            borrower="Can add collateral, take out any above the starting margin, or repay early. Repaying early costs the same: there is no discount."
            lender="Nothing to do. No one can call the loan early while its collateral covers the margin."
          />
          <Stage
            tag={`Day ${loan.termDays}`}
            title="Repay"
            borrower={`Repays ${owed} within 24 hours of maturity on Testnet. The collateral comes back in the same transaction.`}
            lender="Waits for the repayment window to close."
          />
          <Stage
            tag="After"
            title="Redeem"
            borrower="Done. Nothing is left open."
            lender={`Redeems the claim tokens for ${face}. If a sale left a shortfall, every holder gets the same share of what was collected.`}
          />
        </ol>
      </div>
    </Section>
  );
}
