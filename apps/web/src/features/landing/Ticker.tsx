import Image from "next/image";
import { COLLATERAL, LOAN_ASSETS, type ListedAsset } from "@/features/market";
import type { StellarAsset } from "@/features/market/server";

const SEVEN = BigInt(10_000_000);
const compact = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

function TokenIcon({ asset }: { asset: ListedAsset }) {
  if (asset.logo) {
    return (
      <Image
        src={asset.logo}
        alt=""
        width={24}
        height={24}
        className={`size-6 shrink-0 object-cover ${asset.round ? "" : "border border-rule"}`}
      />
    );
  }
  return (
    <span className="grid size-6 shrink-0 place-items-center bg-ink text-[0.5625rem] font-semibold text-ground">
      {asset.code.replace(/^de/, "").slice(0, 4)}
    </span>
  );
}

function Row({
  assets,
  stellar,
  hidden,
}: {
  assets: ListedAsset[];
  stellar: Map<string, StellarAsset>;
  hidden: boolean;
}) {
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {assets.map((asset) => {
        const chain = stellar.get(asset.code);
        if (!chain) return null;
        return (
          <li
            key={asset.code}
            className="flex items-center gap-2.5 border-r border-rule px-6 whitespace-nowrap last:border-r-0"
          >
            <TokenIcon asset={asset} />
            <span className="font-semibold text-ink">{asset.code}</span>
            <span className="tabular text-ink">{compact(Number(chain.supply / SEVEN))} issued</span>
            <span className="text-ink-3">
              {chain.holders.toLocaleString("en-US")} holders · {asset.issuer}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Ticker({ stellar }: { stellar: StellarAsset[] }) {
  const byCode = new Map(stellar.map((asset) => [asset.code, asset]));
  const assets = [...LOAN_ASSETS, ...COLLATERAL];
  if (byCode.size === 0) return null;
  return (
    <section
      aria-label="The assets Usance lists, as they stand on Stellar today, read from the network"
      className="group relative overflow-hidden border-y border-rule bg-raised py-4 text-[0.9375rem]"
    >
      <div className="ticker-mask marquee flex w-max group-hover:[animation-play-state:paused]">
        <Row assets={assets} stellar={byCode} hidden={false} />
        <Row assets={assets} stellar={byCode} hidden />
      </div>
    </section>
  );
}
