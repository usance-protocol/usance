import { Container } from "@/components/ui/Container";

const TX_BASE = "https://stellar.expert/explorer/testnet/tx/";

const STEPS = [
  {
    what: "Proposal queued: set the auction's locker",
    hash: "5afc8a396df67e0c0365dabe0a9974f2ce51cd1a28242d497a5141a0d0dcebae",
  },
  {
    what: "Guardian cancels a queued role grant",
    hash: "4160f7dce6f7de14751b7ad73ac08f8abcc406a8df372b3c4ed47361e4c556b2",
  },
  {
    what: "Locker set, after the delay",
    hash: "ae4c1d4742aa552c5e07a5e351ac9a544deeb2c6f8b2a955045fa313211186b2",
  },
  {
    what: "Price sources set, after the delay",
    hash: "e888a23087bbc04e78bcf1650db8d701271094dbf7a5a2cda50df45848f740d9",
  },
  {
    what: "Guardian pauses at once",
    hash: "4963bc876a33896c6b074b53680e9320e998687380225ef672a3928f58125239",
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
