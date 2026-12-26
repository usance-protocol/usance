import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SplitHeading } from "@/features/motion";

type Action = { href: string; label: string };

const DEFAULT = {
  title: "Set your rate.",
  muted: "Know your term.",
  lead: "Borrow or lend USDC at one fair rate, fixed from the day the auction ends to the day the loan does.",
  primary: { href: "/desk", label: "Launch app" },
  secondary: { href: "/desk/testnet", label: "Get free test funds" },
};

const PROMISES = [
  { title: "One fair rate", body: "Everyone matched in an auction gets the same rate." },
  {
    title: "Fixed to the last day",
    body: "What you repay or earn is known before the loan starts.",
  },
  { title: "Free to try", body: "Use free test funds on Stellar Testnet, no real money." },
];

export function FinalCta({
  title = DEFAULT.title,
  muted = DEFAULT.muted,
  lead = DEFAULT.lead,
  primary = DEFAULT.primary,
  secondary = DEFAULT.secondary,
  promises = PROMISES,
}: {
  title?: string;
  muted?: string;
  lead?: string;
  primary?: Action;
  secondary?: Action;
  promises?: { title: string; body: string }[];
}) {
  return (
    <section aria-labelledby="final-heading" className="border-t border-rule bg-sunken">
      <Container className="flex flex-col items-center gap-10 py-[clamp(6rem,13vw,10.5rem)] text-center">
        <span className="mono-87 inline-flex items-center gap-2 border border-rule-strong px-3 py-1.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
          <span aria-hidden="true" className="size-1.5 bg-accent" />
          Live on Stellar Testnet
        </span>
        <SplitHeading
          id="final-heading"
          className="display-1 mx-auto max-w-[20ch] text-[clamp(2.75rem,6vw,5.5rem)]"
          lines
          wrap
          parts={[
            { text: title, line: 0 },
            { text: muted, line: 1, muted: true },
          ]}
          mutedClassName="text-ink-2"
        />
        <p className="mx-auto max-w-[34rem] text-[1.1875rem] leading-[1.6] text-ink-2">{lead}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonLink href={primary.href} arrow>
            {primary.label}
          </ButtonLink>
          <ButtonLink href={secondary.href} tone="outline">
            {secondary.label}
          </ButtonLink>
        </div>
        <ul className="mt-6 grid w-full max-w-4xl grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
          {promises.map((promise) => (
            <li
              key={promise.title}
              className="flex flex-col gap-2 bg-raised px-6 py-7 text-left sm:items-center sm:text-center"
            >
              <span className="font-semibold text-ink">{promise.title}</span>
              <span className="text-small leading-relaxed text-ink-2">{promise.body}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
