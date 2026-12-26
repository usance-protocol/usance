import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SplitHeading } from "@/features/motion";

const STANDING = [
  { label: "Network", value: "Stellar Testnet only", note: "Test funds, no real money" },
  { label: "Independent audit", value: "Not yet", note: "Required before the live network" },
  { label: "Upgrades", value: "None", note: "No contract can replace its own code" },
  {
    label: "Change delay",
    value: "120 ledgers",
    note: "About ten minutes; two days on the live network",
  },
];

export function SecurityHero() {
  return (
    <section aria-labelledby="security-heading" className="bg-ground">
      <Container className="grid grid-cols-1 gap-14 pt-[clamp(4rem,10vh,7rem)] pb-[clamp(4rem,8vw,6rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
        <div className="flex flex-col gap-8">
          <p className="text-[0.9375rem] font-medium text-link">Security</p>
          <SplitHeading
            id="security-heading"
            as="h1"
            immediate
            className="display-1 max-w-[15ch] text-[clamp(2.6rem,4.6vw,4.4rem)]"
            parts={[{ text: "The contracts hold the money. No one else does." }]}
          />
          <p className="max-w-[38rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            Funds sit in contracts that no key can empty. Every change waits in public, a guardian
            can only slow things down, and the steps that return money can never be paused. This
            page sets out what is protected, what has been tested, and what is still open.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="#cannot-stop" arrow>
              What can never be paused
            </ButtonLink>
            <ButtonLink href="#open" tone="outline">
              What is still open
            </ButtonLink>
          </div>
        </div>
        <figure className="flex flex-col border border-rule bg-raised">
          <figcaption className="flex items-center justify-between gap-4 border-b border-rule px-6 py-4">
            <span className="font-semibold">Where it stands</span>
            <span className="mono-87 border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase">
              Testnet
            </span>
          </figcaption>
          <dl>
            {STANDING.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-1 gap-1 border-b border-rule px-6 py-5 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6"
              >
                <dt className="text-small text-ink-2">{row.label}</dt>
                <dd className="flex flex-col gap-0.5">
                  <span className="text-[1.25rem] font-semibold tracking-[-0.01em]">
                    {row.value}
                  </span>
                  <span className="text-small text-ink-2">{row.note}</span>
                </dd>
              </div>
            ))}
          </dl>
        </figure>
      </Container>
    </section>
  );
}
