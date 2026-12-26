import { Section } from "@/components/ui/Section";

const KEYS = [
  {
    title: "Two signatures on every control key",
    body: "The accounts that propose and cancel changes need an ML-DSA-65 signature and an Ed25519 signature for every action. If either scheme is ever broken, the other still protects the account.",
  },
  {
    title: "Quantum-safe wallets work today",
    body: "A test signs real transactions with an ML-DSA account and takes it through a whole loan: bid, offer, reveal, settle, repay and redeem.",
  },
];

export function Keys() {
  return (
    <Section
      id="keys"
      tone="raised"
      label="Keys"
      title="Ready for quantum computers."
      lead="Quantum computers could one day break the signatures most accounts use today. Usance requires a quantum-resistant signature beside the usual one, following the Stellar Development Foundation's advice."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2">
        {KEYS.map((key) => (
          <div key={key.title} className="flex flex-col gap-3 bg-ground p-6 sm:p-8">
            <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{key.title}</h3>
            <p className="leading-relaxed text-ink-2">{key.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
