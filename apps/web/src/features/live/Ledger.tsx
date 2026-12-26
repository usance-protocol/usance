import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { CopyButton } from "@/components/ui/CopyButton";
import { explorerContractUrl, shortAddress } from "@/lib/format";
import { LEDGER } from "./parts";
import { StateTag } from "./StateTag";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

export function Ledger() {
  return (
    <section aria-label="Every part of Usance" className="bg-ground">
      <Container className="flex flex-col gap-20 pb-[clamp(6rem,12vw,10rem)]">
        {LEDGER.map((group) => (
          <section
            key={group.id}
            id={group.id}
            aria-labelledby={`${group.id}-heading`}
            className="grid scroll-mt-24 grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]"
          >
            <div className="flex flex-col gap-3 lg:sticky lg:top-28 lg:self-start">
              <h2 id={`${group.id}-heading`} className="text-h2 stretch-112">
                {group.title}
              </h2>
              <p className="max-w-[22rem] text-ink-2">{group.lead}</p>
            </div>
            <ul className="border-t border-rule-strong">
              {group.rows.map((row) => (
                <li
                  key={row.name}
                  className="grid grid-cols-1 gap-3 border-b border-rule py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8"
                >
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-semibold">{row.name}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-ink-2">{row.detail}</p>
                  </div>
                  <div className="md:justify-self-end">
                    {row.address ? (
                      <span className="flex items-center gap-2">
                        <a
                          href={explorerContractUrl("testnet", row.address)}
                          className="mono-87 inline-flex items-center gap-1 font-mono text-[12px] text-link underline-offset-4 hover:underline"
                        >
                          {shortAddress(row.address)}
                          <ArrowUpRight aria-hidden="true" className="size-3.5" {...icon} />
                          <span className="sr-only">Open {row.name} in the block explorer</span>
                        </a>
                        <CopyButton value={row.address} label={`${row.name} contract ID`} />
                      </span>
                    ) : (
                      <StateTag state={row.state} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </section>
  );
}
