import type { ReactNode } from "react";
import { Section } from "@/components/ui/Section";

const RULES = [
  {
    title: "One rate for everyone",
    body: "The rate sits halfway between the last lender and the last borrower needed to match the most money, taking the lower basis point when it falls between two. Every matched order trades at it, whatever rate it named.",
  },
  {
    title: "Who is filled",
    body: "Orders better than that edge are filled in full. Orders exactly at the edge share what is left in proportion to their size, the rule US Treasury auctions use.",
  },
  {
    title: "When nothing matches",
    body: "If nothing matches, or less than the market's minimum, the auction fails and every order is refunded with its deposit.",
  },
  {
    title: "Same cost at any size",
    body: "Revealed amounts are kept per basis point in a fixed tree, so opening and clearing cost the same for ten bids or ten thousand.",
  },
];

export function Clearing({ children }: { children: ReactNode }) {
  return (
    <Section
      id="clearing"
      tone="raised"
      layout="stacked"
      label="04 · Clearing"
      title="Try the clearing."
      lead="Borrowers set the most they will pay, lenders the least they will take. Move a limit and watch the rate move. This runs the auction contract's clearing rule, tested against the contract's own cases."
    >
      {children}
      <ul className="grid grid-cols-1 gap-x-10 border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
        {RULES.map((rule) => (
          <li key={rule.title} className="flex flex-col gap-2 border-b border-rule py-6">
            <h3 className="font-semibold">{rule.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{rule.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
