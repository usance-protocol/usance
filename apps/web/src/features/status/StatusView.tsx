import { CopyButton } from "@/components/ui/CopyButton";
import { Tag } from "@/components/ui/Tag";
import {
  approxDuration,
  explorerContractUrl,
  formatInteger,
  networkName,
  shortAddress,
} from "@/lib/format";
import { CONTRACT_COPY, type ProtocolStatus } from "./types";

const SECONDS_PER_LEDGER = 5;

function Vital({
  label,
  value,
  detail,
}: {
  label: string;
  value: React.ReactNode;
  detail: string;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-rule pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6 md:first:border-l-0 md:first:pl-0">
      <dt className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
        {label}
      </dt>
      <dd className="stretch-112 tabular text-[clamp(2rem,3.4vw,3rem)] leading-none font-semibold tracking-[-0.03em]">
        {value}
      </dd>
      <p className="text-small text-ink-2">{detail}</p>
    </div>
  );
}

export function StatusView({ status }: { status: ProtocolStatus }) {
  const network = networkName(status.networkPassphrase);
  const lag =
    status.indexedThrough === null
      ? null
      : Math.max(0, status.latestLedger - status.indexedThrough);

  return (
    <div className="flex flex-col gap-20">
      <dl className="grid gap-8 md:grid-cols-4 md:gap-0">
        <Vital
          label="Network"
          value={network === "public" ? "Mainnet" : network === "testnet" ? "Testnet" : "Unknown"}
          detail={network === null ? status.networkPassphrase : "Stellar"}
        />
        <Vital
          label="Market"
          value={
            <span className={status.marketPaused ? "text-loss" : "text-gain"}>
              {status.marketPaused ? "Paused" : "Open"}
            </span>
          }
          detail={
            status.marketPaused
              ? "The guardian has paused new auctions."
              : "Auctions can open on schedule."
          }
        />
        <Vital
          label="Latest ledger"
          value={formatInteger(status.latestLedger)}
          detail="From Stellar RPC"
        />
        <Vital
          label="Indexer behind"
          value={lag === null ? "Not started" : `${formatInteger(lag)}`}
          detail={
            lag === null
              ? "No ledger indexed yet."
              : `ledgers, about ${approxDuration(lag * SECONDS_PER_LEDGER)}`
          }
        />
      </dl>

      <section aria-labelledby="contracts-heading" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="contracts-heading" className="stretch-108 text-h2">
            Contracts
          </h2>
          <p className="text-small text-ink-2">Every ID links to the contract on Stellar Expert.</p>
        </div>
        <ul className="border-t border-rule">
          {status.contracts.map((contract) => {
            const copy = CONTRACT_COPY[contract.role];
            return (
              <li
                key={contract.role}
                className="grid gap-4 border-b border-rule py-6 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] md:items-center md:gap-8"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-2.5 bg-accent" />
                  <span className="stretch-108 text-h3">{copy.name}</span>
                </div>
                <p className="text-ink-2">{copy.does}</p>
                <div className="flex items-center gap-2">
                  <a
                    href={explorerContractUrl(network ?? "testnet", contract.id)}
                    target="_blank"
                    rel="noreferrer"
                    title={contract.id}
                    className="mono-87 font-mono text-machine text-link underline-offset-4 hover:underline"
                  >
                    {shortAddress(contract.id)}
                  </a>
                  <CopyButton value={contract.id} label={`${copy.name} contract ID`} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {status.source === "sample" ? (
        <p className="flex items-center gap-3 text-small text-ink-2">
          <Tag tone="warn">Sample data</Tag>
          Figures on this page are samples until the app reads the live indexer.
        </p>
      ) : null}
    </div>
  );
}

export function StatusSkeleton() {
  return (
    <div className="flex flex-col gap-20" aria-busy="true" aria-label="Loading status">
      <div className="grid gap-8 md:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex flex-col gap-3">
            <span className="block h-3 w-24 bg-sunken" />
            <span className="block h-12 w-40 bg-sunken" />
            <span className="block h-3 w-32 bg-sunken" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        {[0, 1, 2, 3, 4].map((index) => (
          <span key={index} className="block h-16 w-full bg-sunken" />
        ))}
      </div>
    </div>
  );
}
