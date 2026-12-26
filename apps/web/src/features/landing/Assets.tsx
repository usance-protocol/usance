"use client";

import { ShieldAlert } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import {
  COLLATERAL,
  LOAN_ASSETS,
  STATUS_LABEL,
  type AssetStatus,
  type ListedAsset,
} from "@/features/market";

const FILTERS: { id: AssetStatus | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "testnet", label: STATUS_LABEL.testnet },
  { id: "candidate", label: "Next to list" },
  { id: "review", label: STATUS_LABEL.review },
  { id: "approval", label: STATUS_LABEL.approval },
];

const PILL: Record<AssetStatus, string> = {
  testnet: "bg-cobalt text-white",
  candidate: "border border-ink/50 text-ink",
  review: "border border-rule-strong/60 text-ink-2",
  approval: "border border-dashed border-rule-strong text-ink-2",
};

function Logo({ asset, size }: { asset: ListedAsset; size: number }) {
  if (asset.logo) {
    return (
      <Image
        src={asset.logo}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 object-cover transition-transform duration-500 group-hover:scale-105 ${asset.round ? "" : "border border-rule"}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center bg-ink text-[0.75rem] font-semibold tracking-[0.04em] text-ground"
      style={{ width: size, height: size }}
    >
      {asset.code.replace(/^de/, "").slice(0, 4)}
    </span>
  );
}

const onTestnet = (asset: ListedAsset) => asset.status === "testnet" || asset.standIn !== undefined;

function matches(asset: ListedAsset, filter: AssetStatus | "all") {
  if (filter === "all") return true;
  if (filter === "testnet") return onTestnet(asset);
  return asset.status === filter;
}

function StandInTag() {
  return (
    <span className="mono-87 inline-flex items-center gap-1.5 bg-cobalt px-2 py-1 font-mono text-label tracking-[0.08em] whitespace-nowrap text-white uppercase">
      <span aria-hidden="true" className="size-1.5 bg-white" />
      Testnet stand-in
    </span>
  );
}

function Pill({ status }: { status: AssetStatus }) {
  return (
    <span
      className={`mono-87 inline-flex items-center gap-1.5 px-2 py-1 font-mono text-label tracking-[0.08em] whitespace-nowrap uppercase ${PILL[status]}`}
    >
      {status === "testnet" ? <span aria-hidden="true" className="size-1.5 bg-white" /> : null}
      {STATUS_LABEL[status]}
    </span>
  );
}

function Card({ asset }: { asset: ListedAsset }) {
  return (
    <article className="group flex flex-col gap-5 border-r border-b border-rule bg-raised p-6 transition-colors hover:bg-ground">
      <div className="flex items-start justify-between gap-4">
        <Logo asset={asset} size={48} />
        {asset.standIn ? <StandInTag /> : <Pill status={asset.status} />}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.01em]">
          {asset.code}
        </h3>
        <p className="text-small text-ink-2">
          {asset.name} · {asset.kind}
        </p>
      </div>
      <p className="text-[0.9375rem] leading-relaxed text-ink-2">{asset.plain}</p>
      <div className="mt-auto flex flex-col gap-1.5 border-t border-rule pt-4 text-small">
        <span className="text-ink">
          {asset.issuer}
          {asset.homeDomain ? <span className="text-ink-2"> · {asset.homeDomain}</span> : null}
        </span>
        <span className="flex items-center gap-1.5 text-ink-2">
          <ShieldAlert
            className="size-3.5 shrink-0"
            strokeLinecap="square"
            strokeLinejoin="miter"
            strokeWidth={1.75}
          />
          {asset.controls}
        </span>
        {asset.standIn ? (
          <>
            <span className="flex items-center gap-1.5 text-ink-2">
              <span aria-hidden="true" className="size-1.5 shrink-0 bg-accent" />
              Live on Testnet as {asset.standIn}, with the same controls
            </span>
            <span className="text-ink-2">
              Live network: {STATUS_LABEL[asset.status].toLowerCase()}
            </span>
          </>
        ) : null}
      </div>
    </article>
  );
}

export function Assets() {
  const [filter, setFilter] = useState<AssetStatus | "all">("all");
  const shown = COLLATERAL.filter((asset) => matches(asset, filter));
  const loan = LOAN_ASSETS[0];
  return (
    <div className="flex flex-col gap-10">
      {loan ? (
        <div className="grid grid-cols-1 gap-6 border border-rule bg-ink p-7 text-ground md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center">
          <Logo asset={loan} size={56} />
          <div className="flex flex-col gap-1">
            <span className="text-small opacity-60">Every loan is in</span>
            <span className="text-[1.5rem] font-semibold tracking-[-0.01em]">
              {loan.code}{" "}
              <span className="font-normal opacity-60">
                · {loan.name}, issued by {loan.issuer}
              </span>
            </span>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 bg-cobalt px-2.5 py-1 text-[0.75rem] font-medium text-white">
            <span className="size-1.5 animate-pulse bg-white" />
            {STATUS_LABEL[loan.status]}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 className="text-[1.25rem] font-semibold">Borrow against</h3>
          <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-1.5">
            {FILTERS.map((item) => {
              const count =
                item.id === "all"
                  ? COLLATERAL.length
                  : COLLATERAL.filter((asset) => matches(asset, item.id)).length;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={`h-9 px-3.5 text-small font-medium transition-colors ${active ? "bg-ink text-ground" : "border border-rule text-ink-2 hover:border-ink/40 hover:text-ink"}`}
                >
                  {item.label} <span className="tabular opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-1 border-t border-l border-rule sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((asset) => (
            <Card key={asset.code} asset={asset} />
          ))}
        </div>
      </div>
    </div>
  );
}
