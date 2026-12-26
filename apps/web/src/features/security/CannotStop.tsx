import { Section } from "@/components/ui/Section";

const GROUPS = [
  {
    title: "In the auction",
    items: ["Opening a bid", "Settling an order", "Refunding an order that can no longer trade"],
  },
  {
    title: "During a loan",
    items: ["Repaying", "Adding collateral", "Redeeming claim tokens after the repayment window"],
  },
  {
    title: "In the lend vault",
    items: [
      "Withdrawing your balance",
      "Collecting a settled or refunded order",
      "Redeeming matured claims",
      "Withdrawing claim tokens",
      "Claiming BLND rewards",
    ],
  },
];

const OPEN = [
  "Clearing an auction",
  "Settling and refunding orders",
  "Opening the next calendar slot",
  "Collecting vault orders",
];

export function CannotStop() {
  return (
    <Section
      id="cannot-stop"
      label="Getting money back"
      title="Pauses stop new risk. They never hold money."
      lead="The guardian can pause new orders, new auctions and new sales. None of the steps below checks a pause, so no role can stop a borrower or a lender from getting their money back."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
        {GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-5 bg-raised p-6 sm:p-7">
            <span className="mono-87 w-fit border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase">
              Never paused
            </span>
            <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{group.title}</h3>
            <ul className="flex flex-col border-t border-rule">
              {group.items.map((item) => (
                <li key={item} className="border-b border-rule py-3 text-ink-2">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-8 border-t border-rule pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex flex-col gap-2">
          <h3 className="text-[1.125rem] font-semibold">If the keeper stops, anyone can finish</h3>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">
            The keeper is a convenience, not a requirement. Each of these steps can be called by any
            account.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          {OPEN.map((item) => (
            <li key={item} className="flex items-center gap-3 border-b border-rule py-3">
              <span aria-hidden="true" className="size-1.5 shrink-0 bg-accent" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
