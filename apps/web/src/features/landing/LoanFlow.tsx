"use client";

import Image from "next/image";
import { COLLATERAL, LOAN_ASSETS, percent, type ListedAsset } from "@/features/market";
import { CountUp } from "./CountUp";
import { usdc } from "./repay";
import { outcome, PARTIES, RATE_BP, TERM_DAYS, type Party } from "./scenario";
import { useAuctionScenario, type Spark, type Status } from "./useAuctionScenario";
import { useBeams, type Beam } from "./useBeams";

const assetFor = (code: string): ListedAsset | undefined =>
  code === "USDC" ? LOAN_ASSETS[0] : COLLATERAL.find((asset) => asset.code === code);

function detail(party: Party, status: Status): { text: string; tone: string } {
  const result = outcome(party);
  const lender = party.role === "lend";
  switch (status) {
    case "idle":
      return { text: "Waiting to bid", tone: "text-ink-3" };
    case "sealed":
      return {
        text: lender ? "Rate sealed ••••" : "Rate sealed •••• · bonds locked",
        tone: "text-ink-2",
      };
    case "revealed":
      return { text: `${lender ? "at least" : "at most"} ${percent(party.bp)}`, tone: "text-ink" };
    case "forfeit":
      return { text: "Not revealed · deposit kept", tone: "text-loss" };
    case "unmatched":
      return { text: "Not matched · refunded", tone: "text-ink-3" };
    case "matched":
      return {
        text:
          result.back > BigInt(0)
            ? `Matched ${usdc(result.filled)} · ${usdc(result.back)} back`
            : `Matched at ${percent(RATE_BP)}`,
        tone: "text-link",
      };
    case "funded":
      return lender
        ? { text: `Receipt · ${usdc(result.owed)} on day ${TERM_DAYS}`, tone: "text-link" }
        : { text: `Received ${usdc(result.received)} USDC`, tone: "text-link" };
    case "done":
      return lender
        ? { text: `Paid ${usdc(result.owed)} USDC`, tone: "text-gain" }
        : { text: `Repaid ${usdc(result.owed)} · bonds back`, tone: "text-gain" };
  }
}

const compact = (value: bigint) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(
    Number(value)
  );

function short(party: Party, status: Status): string {
  const lender = party.role === "lend";
  switch (status) {
    case "idle":
      return "Waiting";
    case "sealed":
      return "Sealed";
    case "revealed":
      return percent(party.bp);
    case "forfeit":
      return "Forfeit";
    case "unmatched":
      return "Refund";
    case "matched":
      return "Matched";
    case "funded":
      return lender ? "Receipt" : "Funded";
    case "done":
      return lender ? "Paid" : "Repaid";
  }
}

function Chip({ party, avatar, status }: { party: Party; avatar: string; status: Status }) {
  const flip = party.side === "right";
  const asset = assetFor(party.code);
  const info = detail(party, status);
  const live = status !== "idle" && status !== "forfeit";
  const border =
    status === "matched" || status === "funded"
      ? "border-cobalt"
      : status === "done"
        ? "border-gain"
        : status === "forfeit"
          ? "border-dashed border-rule-strong"
          : "border-rule";
  return (
    <div
      data-anchor={party.side}
      data-key={party.key}
      className={`flex flex-col items-center gap-1.5 border bg-raised px-1.5 py-2 transition-[border-color,opacity] duration-500 md:flex-row md:gap-4 md:px-3 md:py-2.5 ${border} ${status === "idle" || status === "forfeit" ? "opacity-60" : ""} ${flip ? "md:flex-row-reverse md:text-right" : ""}`}
    >
      <span className="relative shrink-0">
        <Image
          src={avatar}
          alt=""
          width={36}
          height={36}
          unoptimized
          className="size-9 border border-rule"
        />
        {asset?.logo ? (
          <Image
            src={asset.logo}
            alt=""
            width={18}
            height={18}
            className={`absolute -bottom-1 size-[18px] object-cover ring-2 ring-raised ${flip ? "-left-1" : "-right-1"} ${asset.round ? "bg-raised" : ""}`}
          />
        ) : null}
      </span>
      <span className="flex flex-col items-center gap-0.5 leading-tight md:hidden">
        <span className="mono-87 font-mono text-[0.6875rem] font-medium">
          {live ? compact(party.amount) : "—"}
        </span>
        <span key={status} className={`fade-up text-[0.625rem] whitespace-nowrap ${info.tone}`}>
          {short(party, status)}
        </span>
      </span>
      <span className="flex min-w-[10.5rem] flex-col gap-0.5 leading-tight max-md:hidden">
        <span className="mono-87 font-mono text-[0.8125rem] font-medium whitespace-nowrap">
          {live ? <CountUp value={Number(party.amount)} /> : <span className="text-ink-3">—</span>}{" "}
          <span className="text-ink-3">{party.code}</span>
        </span>
        <span key={status} className={`fade-up text-[0.6875rem] whitespace-nowrap ${info.tone}`}>
          {info.text}
        </span>
      </span>
    </div>
  );
}

const TONE: Record<Spark["tone"], string> = {
  ink: "stroke-ink-2",
  cobalt: "stroke-cobalt",
  gain: "stroke-gain",
};

function SparkPath({ beam, spark, delay }: { beam: Beam; spark: Spark; delay: number }) {
  return (
    <path
      key={spark.n}
      d={beam.d}
      fill="none"
      pathLength={1}
      strokeLinecap="round"
      strokeWidth="2.5"
      className={`${spark.dir === "in" ? "spark-in" : "spark-out"} ${TONE[spark.tone]}`}
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

export function LoanFlow({ avatars }: { avatars: Record<string, string> }) {
  const { container, layout } = useBeams();
  const { stage, scene } = useAuctionScenario();
  const left = PARTIES.filter((p) => p.side === "left");
  const right = PARTIES.filter((p) => p.side === "right");
  const latest = (side: "left" | "right") =>
    PARTIES.filter((p) => p.side === side)
      .map((p) => scene.sparks[p.key])
      .filter((spark): spark is Spark => spark !== undefined)
      .sort((a, b) => b.n - a.n)[0];

  return (
    <div ref={stage} className="w-full">
      <div
        ref={container}
        role="img"
        aria-label={`A simulated Usance auction: bids are sealed, then revealed, one rate of ${percent(RATE_BP)} is set, loans start, and on day ${TERM_DAYS} borrowers repay and lenders are paid.`}
        className="relative mt-8 mb-8 flex w-full flex-col items-stretch gap-32 md:mb-0 md:grid md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-0"
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {layout.branches.map((beam) => {
            const key = beam.key.split("-")[1] ?? "";
            const status = scene.statuses[key] ?? "idle";
            const tone =
              status === "forfeit"
                ? "stroke-rule-strong"
                : status === "done"
                  ? "stroke-gain"
                  : status === "matched" || status === "funded"
                    ? "stroke-cobalt"
                    : "stroke-rule-strong";
            return (
              <path
                key={`${beam.key}-base`}
                d={beam.d}
                fill="none"
                className={`${tone} transition-[stroke,opacity] duration-700`}
                strokeOpacity={status === "idle" || status === "forfeit" ? 0.3 : 0.55}
                strokeDasharray={status === "forfeit" ? "3 4" : undefined}
                strokeWidth="1"
              />
            );
          })}
          {layout.trunks.map((beam) => (
            <path
              key={`${beam.key}-base`}
              d={beam.d}
              fill="none"
              className="stroke-ink"
              strokeOpacity="0.35"
              strokeWidth="2"
            />
          ))}
          <g className="flow-glow">
            {layout.branches.map((beam) => {
              const key = beam.key.split("-")[1] ?? "";
              const spark = scene.sparks[key];
              if (!spark) return null;
              return (
                <SparkPath
                  key={`${beam.key}-${spark.n}`}
                  beam={beam}
                  spark={spark}
                  delay={spark.dir === "out" ? 0.55 : 0}
                />
              );
            })}
            {layout.trunks.map((beam) => {
              const spark = latest(beam.side);
              if (!spark) return null;
              return (
                <SparkPath
                  key={`${beam.key}-${spark.n}`}
                  beam={beam}
                  spark={spark}
                  delay={spark.dir === "in" ? 0.75 : 0}
                />
              );
            })}
          </g>
        </svg>

        <div className="relative grid grid-cols-5 gap-2 md:flex md:flex-col md:gap-4">
          <span className="absolute -top-7 left-0 text-[0.75rem] font-medium whitespace-nowrap text-ink-3">
            {left[0]?.role === "lend" ? "Lenders" : "Borrowers"}
            <span className="max-md:hidden">
              {left[0]?.role === "lend" ? " · USDC" : " · bonds"}
            </span>
          </span>
          {left.map((party) => (
            <Chip
              key={party.key}
              party={party}
              avatar={avatars[party.seed] ?? ""}
              status={scene.statuses[party.key] ?? "idle"}
            />
          ))}
        </div>

        <div className="relative flex flex-col items-center">
          <div
            data-hub
            className="relative grid size-16 place-items-center border border-rule bg-ground shadow-[0_24px_48px_-28px_rgb(0_0_0/0.45)] md:size-28"
          >
            <svg
              viewBox="0 0 48 48"
              className="relative size-8 text-ink md:size-14"
              aria-hidden="true"
            >
              <path d="M0 0H48V48H0V21H33V15H0Z" fill="currentColor" />
              <rect x="33" y="15" width="6" height="6" fill="var(--color-cobalt)" />
            </svg>
            <span
              className={`absolute inset-0 grid place-items-center bg-ink transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${scene.rate ? "scale-100" : "scale-0"}`}
            >
              <svg viewBox="0 0 48 48" className="size-8 text-ground md:size-14" aria-hidden="true">
                <path d="M0 0H48V48H0V21H33V15H0Z" fill="currentColor" />
                <rect x="33" y="15" width="6" height="6" fill="var(--color-cobalt)" />
              </svg>
            </span>
          </div>
          <div className="absolute flex flex-col gap-1.5 max-md:top-1/2 max-md:left-[calc(50%+2.75rem)] max-md:w-[min(7.5rem,calc(50%-3.25rem))] max-md:-translate-y-1/2 max-md:items-start max-md:text-left md:top-full md:mt-4 md:w-60 md:items-center md:text-center">
            <span key={scene.title} className="fade-up text-[0.8125rem] font-semibold">
              {scene.title}
            </span>
            <span key={scene.note} className="fade-up text-[0.6875rem] text-ink-3">
              {scene.note}
            </span>
            {scene.day !== null ? (
              <span className="mt-1 flex w-full flex-col gap-1">
                <span className="relative h-1 bg-rule">
                  <span
                    className="absolute inset-y-0 left-0 bg-ink transition-[width] duration-200"
                    style={{ width: `${(scene.day / TERM_DAYS) * 100}%` }}
                  />
                </span>
                <span className="tabular text-[0.6875rem] text-ink-2">
                  Day {scene.day} of {TERM_DAYS}
                </span>
              </span>
            ) : null}
            <span
              className={`tabular mt-1 bg-cobalt px-2.5 py-1 text-[0.8125rem] font-semibold text-white transition-opacity duration-500 ${scene.rate ? "opacity-100" : "opacity-0"}`}
            >
              {percent(RATE_BP)} fixed
            </span>
          </div>
        </div>

        <div className="relative grid grid-cols-5 gap-2 md:flex md:flex-col md:items-end md:gap-4">
          <span className="absolute right-0 text-[0.75rem] font-medium whitespace-nowrap text-ink-3 max-md:-bottom-7 md:-top-7">
            {right[0]?.role === "lend" ? "Lenders" : "Borrowers"}
            <span className="max-md:hidden">
              {right[0]?.role === "lend" ? " · USDC" : " · bonds"}
            </span>
          </span>
          {right.map((party) => (
            <Chip
              key={party.key}
              party={party}
              avatar={avatars[party.seed] ?? ""}
              status={scene.statuses[party.key] ?? "idle"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
