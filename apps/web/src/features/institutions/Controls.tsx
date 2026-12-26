import { Section } from "@/components/ui/Section";

const CONTROLS = [
  {
    control: "Approval",
    what: "One locker contract to approve. If it cannot hold your token, the bid fails and the borrower keeps everything.",
  },
  {
    control: "Freeze",
    what: "Tested frozen at every step of a loan: after the bid, after clearing, during a sale and at repayment.",
  },
  {
    control: "Clawback",
    what: "Detected. New bids and withdrawals in that token stop, and the loss is shared equally by every borrower in it.",
  },
  {
    control: "Approved buyers",
    what: "In a sale only buyers your token accepts can buy, and listing needs at least one buyer you approved.",
  },
  {
    control: "Price",
    what: "Your published value inside a band: it can rise only at a set yearly rate and fall only by a set discount.",
  },
  {
    control: "Identity",
    what: "Collateral is identified by contract address, so a look-alike token using your code is never accepted.",
  },
];

function Layers() {
  const plates = [5, 4, 3, 2, 1, 0];
  return (
    <svg viewBox="0 0 320 360" aria-hidden="true" className="h-auto w-full max-w-[22rem]">
      {plates.map((index) => {
        const y = 60 + index * 44;
        const top = index === 0;
        return (
          <g key={index}>
            <path
              d={`M160 ${y} L290 ${y + 38} L160 ${y + 76} L30 ${y + 38} Z`}
              fill={top ? "var(--color-accent)" : "#353949"}
              stroke={top ? "var(--color-accent)" : "rgb(236 235 230 / 0.28)"}
              strokeWidth="1"
            />
            {top ? <rect x="152" y={y + 30} width="16" height="16" fill="#ffffff" /> : null}
          </g>
        );
      })}
    </svg>
  );
}

export function Controls() {
  return (
    <Section
      id="controls"
      label="Issuer controls"
      title="Your controls keep working."
      muted="All of them."
      lead="RedStone traced Stellar's unused collateral to approval, freeze and clawback. Usance was designed around them, and each Testnet stand-in carries its real token's controls so they are tested, not assumed."
      tone="dark"
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center">
        <div className="flex justify-center bg-white/[0.03] px-6 py-10">
          <Layers />
        </div>
        <dl className="flex flex-col">
          {CONTROLS.map((row) => (
            <div
              key={row.control}
              className="grid grid-cols-1 gap-2 border-b border-white/12 py-5 first:pt-0 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-8"
            >
              <dt className="font-semibold text-stone">{row.control}</dt>
              <dd className="text-[0.9375rem] leading-relaxed text-stone/75">{row.what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
