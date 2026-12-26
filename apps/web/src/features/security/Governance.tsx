import { Container } from "@/components/ui/Container";

const TX_BASE = "https://stellar.expert/explorer/testnet/tx/";

const STEPS = [
  {
    what: "Proposal queued: set the auction's locker",
    hash: "4cbce59814144679c9cec05b61c9dbc576df5f226d9e9a9bfddadf35a61d7739",
  },
  {
    what: "Guardian cancels a queued role grant",
    hash: "b13281af99afd2e60a0b338991d05536d57265ae5eab04a255511eb69bc6a41d",
  },
  {
    what: "Locker set, after the delay",
    hash: "e5a1d01dd32319b1a6539f88a66f84ecf5bfe6b370b19e84e9609bbdeb94a944",
  },
  {
    what: "Price sources set, after the delay",
    hash: "a8d64a3981ec02061b223e7fa17a2b0e68c2de5a636f59e3c6f92c103481457a",
  },
  {
    what: "Guardian pauses at once",
    hash: "5b85d3d16da2ca95ab2acccca8b294886830c09cb1fd0e3ee57dc80bb3e13a6a",
  },
] as const;

const FACTS = [
  {
    label: "Delay",
    value: "120 ledgers",
    detail: "about ten minutes on Testnet",
  },
  { label: "Guardian", value: "Cancel or pause", detail: "separate keys, acts at once" },
  { label: "Signatures", value: "Ed25519 + ML-DSA", detail: "both required on every control key" },
] as const;

export function Governance() {
  return (
    <section aria-labelledby="governance-heading" className="bg-band text-band-ink">
      <Container className="grid grid-cols-1 gap-16 py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-10">
          <h2 id="governance-heading" className="stretch-112 text-h1">
            Every change waits <span className="text-band-ink-2">in public.</span>
          </h2>
          <dl className="grid gap-8">
            {FACTS.map((fact) => (
              <div key={fact.label} className="grid gap-1 border-t border-band-raised pt-5">
                <dt className="mono-87 font-mono text-label tracking-[0.08em] text-band-ink-2 uppercase">
                  {fact.label}
                </dt>
                <dd className="stretch-108 text-h3">{fact.value}</dd>
                <dd className="text-small text-band-ink-2">{fact.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-5">
          <p className="mono-87 font-mono text-label tracking-[0.08em] text-band-ink-2 uppercase">
            On Testnet, signed and recorded
          </p>
          <ol className="flex flex-col">
            {STEPS.map((step, index) => (
              <li
                key={step.hash}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 border-t border-band-raised py-5"
              >
                <span className="mono-87 tabular font-mono text-machine text-band-ink-2">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="flex flex-col gap-1">
                  <span>{step.what}</span>
                  <a
                    href={`${TX_BASE}${step.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mono-87 font-mono text-machine text-band-link underline-offset-4 hover:underline"
                  >
                    {step.hash.slice(0, 12)}…
                  </a>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
