import { Section } from "@/components/ui/Section";

const AUDIENCES = [
  {
    who: "Holders who need cash",
    title: "Borrow without selling.",
    body: "Funds, market makers and treasuries holding tokenized bonds raise USDC for a known period and keep their position.",
    points: [
      "Rate and repayment known before the loan starts",
      "7, 28 or 91 days; 7-day auctions every day",
      "Repay in part or in full at any time",
      "Add collateral at any time; that can never be paused",
    ],
  },
  {
    who: "Holders of USDC",
    title: "A fixed return for a fixed time.",
    body: "Lend USDC at your minimum rate and earn the auction's rate to the last day, with tokenized bonds behind every loan.",
    points: [
      "One clearing rate for every lender matched",
      "Waiting cash earns Blend's variable rate in the vault",
      "Receipt is a standard Stellar token you can transfer",
      "Paid first when collateral is sold",
    ],
  },
  {
    who: "Issuers",
    title: "Your token, used as collateral.",
    body: "Give holders of your token a place to borrow against it, without switching off the controls your compliance relies on.",
    points: [
      "One locker contract to approve",
      "Freeze, clawback and approved buyers respected",
      "Priced by your published value inside a band",
      "Identified by contract address, never by name",
    ],
  },
];

export function Audiences() {
  return (
    <Section
      id="who"
      label="Who it is for"
      title="Three sides of one market."
      lead="Usance is built for institutional size first: the people who hold tokenized bonds, the people who lend against them, and the issuers behind them."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule lg:grid-cols-3">
        {AUDIENCES.map((audience) => (
          <article key={audience.who} className="flex flex-col gap-6 bg-raised p-7 lg:p-8">
            <p className="mono-87 font-mono text-label tracking-[0.08em] text-link uppercase">
              {audience.who}
            </p>
            <div className="flex flex-col gap-3">
              <h3 className="stretch-108 text-[1.625rem] leading-tight font-semibold tracking-[-0.02em]">
                {audience.title}
              </h3>
              <p className="text-[0.9375rem] leading-relaxed text-ink-2">{audience.body}</p>
            </div>
            <ul className="mt-auto flex flex-col border-t border-rule">
              {audience.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 border-b border-rule py-3 text-[0.9375rem] last:border-b-0"
                >
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 bg-accent" />
                  {point}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </Section>
  );
}
