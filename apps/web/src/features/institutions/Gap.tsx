import { Section } from "@/components/ui/Section";

const FIGURES = [
  {
    value: "$3.56B",
    label: "in tokenized real-world assets on Stellar",
    source: "RedStone, 16 Oct 2026",
    href: "https://www.redstone.finance/research/next-phase-rwa-stellar-2026/",
  },
  {
    value: "≈ 0.1 %",
    label: "of it posted as loan collateral",
    source: "RedStone, 16 Oct 2026",
    href: "https://www.redstone.finance/research/next-phase-rwa-stellar-2026/",
  },
  {
    value: "≈ $22M",
    label: "borrowed across all of Stellar's lending markets",
    source: "DefiLlama, 24 Dec 2026",
    href: "https://defillama.com/chain/stellar",
  },
  {
    value: "72",
    label: "hourly repo rolls against USDM1 by Ascend and M1X",
    source: "Securities Finance Times, Oct 2026",
    href: "https://www.securitiesfinancetimes.com/securitieslendingnews/repoarticle.php?article_id=229094",
  },
];

export function Gap() {
  return (
    <Section
      id="gap"
      label="Why repo, why now"
      title="Billions in tokenized bonds."
      muted="Almost none of it borrowed against."
      lead="The controls that brought issuers to Stellar, approval, freeze and clawback, also keep their tokens out of lending markets that cannot handle them. Institutions have already run repo on Stellar by hand. Usance runs it as an open market."
      tone="raised"
    >
      <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        {FIGURES.map((figure) => (
          <div key={figure.label} className="flex flex-col gap-3 bg-ground p-7">
            <dt className="order-2 text-[0.9375rem] leading-snug text-ink">{figure.label}</dt>
            <dd className="tabular stretch-112 order-1 text-[clamp(2.25rem,3.6vw,3.25rem)] leading-none font-semibold tracking-[-0.03em]">
              {figure.value}
            </dd>
            <dd className="order-3 mt-auto pt-4 text-[0.75rem] text-ink-2">
              <a
                href={figure.href}
                target="_blank"
                rel="noreferrer"
                className="underline-offset-4 hover:text-link hover:underline"
              >
                {figure.source}
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
