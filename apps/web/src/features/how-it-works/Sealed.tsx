import { Eye, EyeOff } from "lucide-react";
import { Section } from "@/components/ui/Section";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

const SEEN = [
  "How much you want to borrow or lend",
  "Which side you are on",
  "Which auction you joined",
];
const HIDDEN = ["Your rate, until bidding closes"];

const FACTS = [
  {
    title: "A fingerprint, not a rate",
    body: "Your order carries a hash of your rate and a random secret. It is tied to one auction, one account and one network, so it cannot be copied anywhere else.",
  },
  {
    title: "Collateral gives nothing away",
    body: "A borrower's collateral is checked against the market's rate cap, not the hidden rate, so its size says nothing about the bid.",
  },
  {
    title: "A small deposit keeps bids real",
    body: "Each order locks 0.5 % of its amount on Testnet, returned at settlement if the bid is opened. A bid never opened is left out and refunded after the auction, less that deposit.",
  },
  {
    title: "No need to come back",
    body: "A bid can carry its rate locked to drand, a public timer. Once bidding closes anyone can open it on time, so its owner never has to return.",
  },
];

export function Sealed() {
  return (
    <Section
      id="sealed"
      label="03 · Sealed bids"
      title="No one sees your rate until bidding closes."
      lead="In an open order book the last person to act can see every price and undercut it. Usance keeps each rate sealed until no more orders can arrive."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2">
        <div className="flex flex-col gap-5 bg-raised p-6 sm:p-8">
          <span className="flex items-center gap-3">
            <Eye aria-hidden="true" className="size-5 text-ink-2" {...icon} />
            <span className="text-[1.125rem] font-semibold">Everyone can see</span>
          </span>
          <ul className="flex flex-col border-t border-rule">
            {SEEN.map((item) => (
              <li key={item} className="border-b border-rule py-3 text-ink-2">
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-5 bg-raised p-6 sm:p-8">
          <span className="flex items-center gap-3">
            <EyeOff aria-hidden="true" className="size-5 text-link" {...icon} />
            <span className="text-[1.125rem] font-semibold">Nobody can see</span>
          </span>
          <ul className="flex flex-col border-t border-rule">
            {HIDDEN.map((item) => (
              <li key={item} className="border-b border-rule py-3 font-semibold">
                {item}
              </li>
            ))}
          </ul>
          <code className="mono-87 block overflow-x-auto border border-rule bg-ground p-4 font-mono text-[11px] leading-relaxed text-ink-2">
            SHA-256(&quot;usance.commit.v2&quot; ‖ network ‖ contract ‖ auction ‖ owner ‖ side ‖
            rate ‖ salt)
          </code>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">
            When bidding closes, the contract recomputes this hash from the rate and secret, and
            accepts the bid only if they match exactly.
          </p>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-x-10 border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
        {FACTS.map((fact) => (
          <li key={fact.title} className="flex flex-col gap-2 border-b border-rule py-6">
            <h3 className="font-semibold">{fact.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{fact.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
