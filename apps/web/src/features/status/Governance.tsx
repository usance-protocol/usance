import { Container } from "@/components/ui/Container";

const TX_BASE = "https://stellar.expert/explorer/testnet/tx/";

const STEPS = [
  {
    what: "Proposal queued: set the auction's locker",
    hash: "828a17add3809225e4880de41b70aa98b3d1fde00f2d71a73e85a1572a29c1c2",
  },
  {
    what: "Guardian cancels a queued role grant",
    hash: "8f344567fa3cdfb34112685ea40f567bc0fd5cbe252f5cbb60edd8ee54102db9",
  },
  {
    what: "Locker set, after the delay",
    hash: "b2a654b652a16cb3adbf0b22857c7cfef1ab1d7af44a828e6b8a1f63af24614e",
  },
  {
    what: "Price sources set, after the delay",
    hash: "aa656c17d680b77ed8c4096fb5506ac84eecf929404320c799008e586bb4753e",
  },
  {
    what: "Guardian pauses at once",
    hash: "6ddb98136aca93aab96151a885a506685239722b0338c6b4aeaafa6e94dd952b",
  },
] as const;

const FACTS = [
  {
    label: "Delay",
    value: "120 ledgers",
    detail: "about ten minutes on Testnet; two days on Mainnet",
  },
  { label: "Guardian", value: "Cancel or pause", detail: "separate keys, acts at once" },
  { label: "Signatures", value: "Ed25519 + ML-DSA", detail: "both required on every control key" },
] as const;

export function Governance() {
  return (
    <section aria-labelledby="governance-heading" className="bg-band text-band-ink">
      <Container className="grid gap-16 py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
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
