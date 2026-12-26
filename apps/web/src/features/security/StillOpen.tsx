import { Section } from "@/components/ui/Section";

const OPEN = [
  {
    title: "No independent audit yet",
    body: "Internal tests and reviews do not replace one. An external audit comes before the live network.",
  },
  {
    title: "The guardian is trusted",
    body: "It can cancel an auction before it clears, which refunds every order. It cannot move funds.",
  },
  {
    title: "Blend is a dependency",
    body: "Cash in the lend vault sits in Blend. A loss there reduces vault balances, and when Blend is fully lent, withdrawals wait for repayments. Settlement never depends on Blend.",
  },
  {
    title: "drand opens automatic bids",
    body: "If the drand network stopped, sealed rates locked to it could not be opened automatically, and bidders would open them by hand.",
  },
  {
    title: "Issuers keep their controls",
    body: "If an issuer freezes the contract's balance of its token, refunds of that token wait until it is unfrozen. A clawback is detected and its loss shared pro rata.",
  },
  {
    title: "Prices come from feeds",
    body: "If a token cannot be priced while bids are opened, its bids are voided and fully refunded rather than trapped.",
  },
];

export function StillOpen() {
  return (
    <Section
      id="open"
      label="Still open"
      title="What is not solved yet, stated plainly."
      lead="Security claims are only useful if the limits are written down too. These are the risks that remain by design or until the live network."
    >
      <ul className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2 lg:grid-cols-3">
        {OPEN.map((item) => (
          <li key={item.title} className="flex flex-col gap-2 bg-raised p-6">
            <h3 className="font-semibold">{item.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{item.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
