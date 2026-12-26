import type { ReactNode } from "react";
import { Section } from "@/components/ui/Section";

const STEPS = [
  {
    title: "A stand-in on Testnet",
    body: "A Testnet token with your token's exact controls, run through every step of a loan. Done for USDY, BENJI and USDM1.",
    done: true,
  },
  {
    title: "Your terms allow it",
    body: "Your token's terms allow a lending contract to hold it.",
    done: false,
  },
  {
    title: "A real value feed",
    body: "A feed publishes your token's value on Stellar, so it is priced by value and never by a thin exchange.",
    done: false,
  },
  {
    title: "Your approvals",
    body: "For a token that needs approval, you approve the locker and at least one buyer for sales.",
    done: false,
  },
  {
    title: "Listed in public",
    body: "The market's terms wait in the public delay, two days on the live network, and the guardian can cancel them.",
    done: false,
  },
];

export function Listing({ children }: { children: ReactNode }) {
  return (
    <Section
      id="listing"
      label="Listing a token"
      title="Five steps to the live network."
      lead="Each real token joins only when every step holds. Until then it stays on Testnet as a stand-in, labelled as one wherever it appears."
    >
      <ol className="grid grid-cols-1 border-t border-rule md:grid-cols-5">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="flex flex-col gap-3 border-b border-rule py-6 md:border-r md:border-b-0 md:px-5 md:first:pl-0 md:last:border-r-0"
          >
            <span className="flex items-center gap-3">
              <span
                className={`mono-87 grid size-8 place-items-center font-mono text-[0.75rem] ${step.done ? "bg-accent text-on-accent" : "border border-rule-strong text-ink-2"}`}
              >
                {index + 1}
              </span>
              <span className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
                {step.done ? "Done on Testnet" : "Per token"}
              </span>
            </span>
            <h3 className="text-[1.125rem] font-semibold">{step.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="pt-6">{children}</div>
    </Section>
  );
}
