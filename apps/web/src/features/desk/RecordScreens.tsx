"use client";

import { useQuery } from "@tanstack/react-query";
import type { AuctionSummary, Sale, Series } from "@usance/api-schema";
import {
  ArrowUpRight,
  CalendarPlus,
  Eye,
  Lock,
  RotateCcw,
  Undo2,
  XCircle,
  Ban,
  CircleCheck,
  Clock,
  Gavel,
  Hourglass,
  LineChart,
  type LucideIcon,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  TrendingDown,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, formatInteger, shortAddress, utcDay, utcTime } from "@/lib/format";
import { phaseOf, type Phase } from "@/lib/phase";
import { breakerState } from "@/lib/saleBreaker";
import { salePriceAt } from "@/lib/salePrice";
import {
  deskKeys,
  type FeedEntry,
  readAuction,
  readFeed,
  readRates,
  readRecord,
  readSales,
  type TermRate,
} from "./data";
import { days, Empty, ICON, Panel, Row, Skeleton, Tag, type Tone } from "./ui";
import { useClock } from "./useClock";

const USDC_DECIMALS = 7;
const PRICE_DECIMALS = 14;
const pct = (ticks: number) => `${(ticks / 100).toFixed(2)}%`;
const usdc = (value: bigint, places = 2) => `${fixedPoint(value, USDC_DECIMALS, places)} USDC`;

const PHASE: Record<Phase, { label: string; tone: Tone }> = {
  Pending: { label: "Opens soon", tone: "plain" },
  Commit: { label: "Taking orders", tone: "accent" },
  Reveal: { label: "Revealing", tone: "warn" },
  Clearable: { label: "Clearing", tone: "warn" },
  Cleared: { label: "Cleared", tone: "good" },
  Failed: { label: "Did not clear", tone: "bad" },
  Cancelled: { label: "Cancelled", tone: "plain" },
};

function times(auction: AuctionSummary) {
  return {
    status: auction.status,
    commitStart: Number(auction.commitStart),
    commitEnd: Number(auction.commitEnd),
    revealEnd: Number(auction.revealEnd),
  };
}

function Tile({
  Icon,
  label,
  value,
  detail,
}: {
  Icon: LucideIcon;
  label: string;
  value: ReactNode;
  detail: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 bg-raised p-5">
      <dt className="flex items-center gap-2 text-ink-2">
        <Icon className="size-4 shrink-0" {...ICON} />
        <span className="mono-87 font-mono text-[10px] tracking-[0.14em] uppercase">{label}</span>
      </dt>
      <dd className="tabular text-[clamp(1.25rem,2vw,1.625rem)] leading-tight font-semibold break-words">
        {value}
      </dd>
      <dd className="text-small text-ink-2">{detail}</dd>
    </div>
  );
}

function Tiles({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-px border border-rule bg-rule lg:grid-cols-4">
      {children}
    </dl>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={label}>
      <Skeleton className="h-28" />
      <Skeleton className="h-72" />
    </div>
  );
}

function Unavailable({ what }: { what: string }) {
  return (
    <div className="border border-rule bg-raised">
      <Empty icon={ShieldAlert} title={`${what} could not be read just now.`}>
        The history API or Stellar Testnet did not answer. The Desk retries on its own.
      </Empty>
    </div>
  );
}

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; text: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`h-9 border px-3.5 text-small font-semibold transition-colors ${value === option.value ? "border-ink bg-ink text-ground" : "border-rule-strong hover:bg-sunken"}`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}

type StatusFilter = "all" | "open" | "cleared" | "failed";

const STATUS_FILTERS = [
  { value: "all", text: "All" },
  { value: "open", text: "Open" },
  { value: "cleared", text: "Cleared" },
  { value: "failed", text: "Did not clear" },
] as const;

export function HistoryScreen() {
  const now = useClock();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [market, setMarket] = useState("all");
  const query = useQuery({
    queryKey: deskKeys.record(),
    queryFn: readRecord,
    refetchInterval: 30_000,
  });
  if (query.isPending) return <Loading label="Reading every auction" />;
  if (query.isError) return <Unavailable what="The auctions" />;
  const all = query.data.auctions;
  const cleared = all.filter((item) => item.status === "Cleared");
  const matched = cleared.reduce((sum, item) => sum + BigInt(item.matched ?? "0"), BigInt(0));
  const weighted = cleared.reduce(
    (sum, item) => sum + BigInt(item.matched ?? "0") * BigInt(item.rateTick ?? 0),
    BigInt(0)
  );
  const average = matched > BigInt(0) ? Number(weighted / matched) : null;
  const list = all
    .filter((item) => {
      if (market !== "all" && item.collateralToken !== market) return false;
      if (status === "open") return item.status === "Open";
      if (status === "cleared") return item.status === "Cleared";
      if (status === "failed") return item.status === "Failed" || item.status === "Cancelled";
      return true;
    })
    .sort((a, b) => b.id - a.id);
  const markets = [
    { value: "all", text: "All markets" },
    ...TESTNET.collaterals.map((item) => ({ value: item.id, text: item.code })),
  ];
  return (
    <div className="flex flex-col gap-6">
      <Tiles>
        <Tile
          Icon={Gavel}
          label="Auctions run"
          value={formatInteger(all.length)}
          detail={`${formatInteger(all.filter((item) => item.status === "Open").length)} open now`}
        />
        <Tile
          Icon={CircleCheck}
          label="Cleared"
          value={formatInteger(cleared.length)}
          detail={`${formatInteger(all.filter((item) => item.status === "Failed").length)} did not clear`}
        />
        <Tile
          Icon={Sigma}
          label="USDC matched"
          value={usdc(matched, 0)}
          detail="Across cleared auctions"
        />
        <Tile
          Icon={Percent}
          label="Average rate"
          value={average === null ? "None yet" : pct(average)}
          detail="Weighted by USDC matched"
        />
      </Tiles>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Chips label="Status" options={STATUS_FILTERS} value={status} onChange={setStatus} />
        <Chips label="Market" options={markets} value={market} onChange={setMarket} />
      </div>
      <Panel
        id="history"
        title="Auctions"
        note={`${formatInteger(list.length)} shown, newest first`}
      >
        {list.length === 0 ? (
          <Empty icon={Gavel} title="No auction matches.">
            Clear a filter to see more of the record.
          </Empty>
        ) : (
          <ul className="flex flex-col">
            {list.map((item) => {
              const phase = phaseOf(times(item), now === 0 ? Number(item.revealEnd) : now);
              const collateral = tokenOf(item.collateralToken);
              return (
                <li key={item.id} className="border-b border-rule last:border-b-0">
                  <Link
                    href={`/desk/history/${item.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-sunken sm:grid-cols-[minmax(0,1.4fr)_7rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:px-5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <AssetMark code={collateral.code} size={32} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">
                          {collateral.code} · {days(item.termDays)}
                        </span>
                        <span className="mono-87 font-mono text-[11px] text-ink-2">
                          Auction {formatInteger(item.id)}
                        </span>
                      </span>
                    </span>
                    <span className="justify-self-end sm:justify-self-start">
                      <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
                    </span>
                    <span className="tabular text-small sm:text-[0.9375rem]">
                      <span className="text-ink-2 sm:hidden">Rate </span>
                      {item.rateTick === null ? "—" : pct(item.rateTick)}
                    </span>
                    <span className="tabular text-small sm:text-[0.9375rem]">
                      <span className="text-ink-2 sm:hidden">Matched </span>
                      {item.matched === null ? "—" : usdc(BigInt(item.matched), 0)}
                    </span>
                    <span className="hidden items-center gap-2 text-small text-ink-2 sm:flex">
                      {utcDay(Number(item.revealEnd))}
                      <ArrowUpRight className="size-4" {...ICON} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function AuctionRecordScreen({ id }: { id: number }) {
  const now = useClock();
  const query = useQuery({
    queryKey: deskKeys.auction(id),
    queryFn: () => readAuction(id),
    refetchInterval: 20_000,
  });
  if (query.isPending) return <Loading label={`Reading auction ${id}`} />;
  if (query.isError) return <Unavailable what={`Auction ${id}`} />;
  const detail = query.data;
  if (detail === null) {
    return (
      <div className="border border-rule bg-raised">
        <Empty icon={Gavel} title={`There is no auction ${id}.`}>
          It may not have been created yet. The full list is on the auction history page.
        </Empty>
      </div>
    );
  }
  const phase = phaseOf(times(detail), now === 0 ? Number(detail.revealEnd) : now);
  const collateral = tokenOf(detail.collateralToken);
  const offers = detail.orders.filter((item) => item.side === "Offer");
  const bids = detail.orders.filter((item) => item.side === "Bid");
  const open = phase === "Commit";
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-small text-ink-2">
        <Link href="/desk/history" className="text-link hover:underline">
          Auction history
        </Link>{" "}
        / Auction {formatInteger(detail.id)}
      </nav>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <AssetMark code={collateral.code} size={48} />
          <div className="flex flex-col gap-1">
            <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
            <h1 className="text-[clamp(1.75rem,3vw,2.5rem)] leading-tight font-semibold tracking-[-0.02em]">
              {collateral.code} {detail.termDays}-day auction
            </h1>
          </div>
        </div>
        {open ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/desk/lend/${detail.id}`}
              className="inline-flex h-11 items-center bg-accent px-5 text-[0.9375rem] font-medium text-on-accent"
            >
              Lend in this auction
            </Link>
            <Link
              href={`/desk/borrow/${detail.id}`}
              className="inline-flex h-11 items-center border border-ink/25 px-5 text-[0.9375rem] font-medium hover:border-ink/60"
            >
              Borrow in this auction
            </Link>
          </div>
        ) : null}
      </header>
      <Tiles>
        <Tile
          Icon={Percent}
          label="Clearing rate"
          value={detail.rateTick === null ? "Not set" : pct(detail.rateTick)}
          detail="One rate for everyone matched"
        />
        <Tile
          Icon={Sigma}
          label="Matched"
          value={detail.matched === null ? "—" : usdc(BigInt(detail.matched), 0)}
          detail="USDC lent at clearing"
        />
        <Tile
          Icon={Wallet}
          label="Orders"
          value={formatInteger(detail.orders.length)}
          detail={`${formatInteger(offers.length)} offers, ${formatInteger(bids.length)} bids`}
        />
        <Tile
          Icon={Clock}
          label={phase === "Commit" ? "Orders close in" : "Reveals closed"}
          value={
            phase === "Commit" ? (
              <Countdown opensAt={Number(detail.commitEnd)} done="Closed" />
            ) : (
              utcDay(Number(detail.revealEnd))
            )
          }
          detail={utcTime(Number(phase === "Commit" ? detail.commitEnd : detail.revealEnd))}
        />
      </Tiles>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel id="orders" title="Orders" note="Rates stay sealed until each order is revealed">
          {detail.orders.length === 0 ? (
            <Empty icon={Wallet} title="No orders yet.">
              Orders appear here as soon as they are placed.
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-small">
                <thead className="text-ink-2">
                  <tr className="border-b border-rule">
                    <th scope="col" className="px-5 py-3 font-medium">
                      Side
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Account
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">
                      Rate
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {detail.orders.map((item) => (
                    <tr key={item.commitment} className="border-b border-rule last:border-b-0">
                      <td className="px-5 py-3">
                        <Tag tone={item.side === "Offer" ? "accent" : "plain"}>
                          {item.side === "Offer" ? "Lend" : "Borrow"}
                        </Tag>
                      </td>
                      <td className="mono-87 px-3 py-3 font-mono text-[12px]">
                        {shortAddress(item.owner)}
                      </td>
                      <td className="tabular px-3 py-3 text-right">
                        {usdc(BigInt(item.amount), 2)}
                      </td>
                      <td className="tabular px-3 py-3 text-right">
                        {item.rateTick === null ? "Sealed" : pct(item.rateTick)}
                      </td>
                      <td className="px-5 py-3 text-ink-2">{item.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <div className="flex flex-col gap-6">
          <Panel id="terms" title="Terms" note="Set when the auction was created">
            <dl className="px-4 py-2 sm:px-5">
              <Row term="Loan length">{days(detail.termDays)}</Row>
              <Row term="Highest rate">{pct(detail.config.rate_cap_ticks)}</Row>
              <Row term="Smallest order">{usdc(BigInt(detail.config.min_order), 2)}</Row>
              <Row term="Collateral to open">{pct(detail.config.initial_margin_bps)}</Row>
              <Row term="Collateral to keep">{pct(detail.config.maintenance_margin_bps)}</Row>
              <Row term="Reveal bond">{pct(detail.config.bond_bps)}</Row>
              <Row term="Servicing fee">{pct(detail.config.servicing_fee_bps)} a year</Row>
            </dl>
          </Panel>
          <Panel id="ledger" title="On chain" note="Every step, in Stellar Testnet's explorer">
            {detail.transactions.length === 0 ? (
              <Empty title="Nothing recorded yet.">Transactions appear as they land.</Empty>
            ) : (
              <ul className="flex flex-col">
                {detail.transactions.map((item) => (
                  <li
                    key={`${item.txHash}-${item.event}`}
                    className="border-b border-rule last:border-b-0"
                  >
                    <a
                      href={`${TESTNET.explorer}/tx/${item.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 px-4 py-3 text-small transition-colors hover:bg-sunken sm:px-5"
                    >
                      <span className="flex flex-col">
                        <span className="font-semibold">{item.event}</span>
                        <span className="text-ink-2">{utcTime(Number(item.closedAt))}</span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 text-ink-2" {...ICON} />
                      <span className="sr-only">, open in the block explorer</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function RateChart({ term }: { term: TermRate }) {
  const points = [...term.history].sort((a, b) => Number(a.revealEnd) - Number(b.revealEnd));
  if (points.length < 2) {
    return (
      <div className="grid h-36 place-items-center border border-dashed border-rule text-small text-ink-2">
        {points.length === 0 ? "No clearings yet" : "One clearing so far"}
      </div>
    );
  }
  const ticks = points.map((item) => item.rateTick);
  const low = Math.min(...ticks);
  const high = Math.max(...ticks);
  const w = 320;
  const h = 120;
  const y = (tick: number) => h - 8 - ((tick - low) / Math.max(1, high - low)) * (h - 16);
  const x = (at: number) => (at / (points.length - 1)) * w;
  const path = points.reduce(
    (d, item, at) => (at === 0 ? `M0 ${y(item.rateTick)}` : `${d}H${x(at)}V${y(item.rateTick)}`),
    ""
  );
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="h-36 w-full border-b border-l border-rule"
        role="img"
        aria-label={`${term.termDays}-day clearing rates from ${pct(ticks[0] ?? 0)} to ${pct(ticks[ticks.length - 1] ?? 0)}`}
      >
        <path
          d={path}
          fill="none"
          className="stroke-accent"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="flex justify-between text-[11px] text-ink-2">
        <span>Low {pct(low)}</span>
        <span>High {pct(high)}</span>
      </figcaption>
    </figure>
  );
}

export function RatesScreen() {
  const query = useQuery({
    queryKey: deskKeys.rates(),
    queryFn: readRates,
    refetchInterval: 60_000,
  });
  if (query.isPending) return <Loading label="Reading term rates" />;
  if (query.isError) return <Unavailable what="Term rates" />;
  const board = query.data;
  const collateral = new Map(board.auctions.map((item) => [item.id, item.collateralToken]));
  const recent = board.terms
    .flatMap((term) => term.history.map((item) => ({ ...item, termDays: term.termDays })))
    .sort((a, b) => Number(b.revealEnd) - Number(a.revealEnd))
    .slice(0, 12);
  return (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-1 gap-px border border-rule bg-rule lg:grid-cols-3">
        {board.terms.map((term) => {
          const latest = [...term.history].sort(
            (a, b) => Number(b.revealEnd) - Number(a.revealEnd)
          )[0];
          return (
            <li key={term.termDays} className="flex flex-col gap-5 bg-raised p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[1.125rem] font-semibold">{days(term.termDays)}</h2>
                <Tag tone={term.published ? "good" : "plain"}>
                  {term.published ? "Published" : "Not yet"}
                </Tag>
              </div>
              <div className="flex flex-col gap-1">
                <span className="mono-87 font-mono text-[10px] tracking-[0.14em] text-ink-2 uppercase">
                  Term rate
                </span>
                <span className="tabular text-[2.25rem] leading-none font-semibold tracking-[-0.02em]">
                  {term.published ? pct(term.published.rateTick) : "—"}
                </span>
                <span className="text-small text-ink-2">
                  {term.published
                    ? `From ${term.published.auctions} auctions, ${usdc(term.published.volume, 0)} matched`
                    : `Needs ${board.minAuctions} cleared auctions in the window`}
                </span>
              </div>
              <RateChart term={term} />
              <p className="flex items-center gap-2 border-t border-rule pt-4 text-small text-ink-2">
                <LineChart className="size-4 shrink-0" {...ICON} />
                {latest
                  ? `Last cleared at ${pct(latest.rateTick)} on ${utcDay(Number(latest.revealEnd))}`
                  : "No auction has cleared at this length yet"}
              </p>
            </li>
          );
        })}
      </ul>
      <Panel
        id="recent"
        title="Recent clearings"
        note={`The feed averages clearings from the last ${Math.round(board.lookbackSeconds / 86_400)} days`}
      >
        {recent.length === 0 ? (
          <Empty icon={LineChart} title="No clearings yet.">
            Each auction that clears adds a rate here.
          </Empty>
        ) : (
          <ul className="flex flex-col">
            {recent.map((item) => {
              const code = tokenOf(collateral.get(item.auctionId) ?? "").code;
              return (
                <li key={item.auctionId} className="border-b border-rule last:border-b-0">
                  <Link
                    href={`/desk/history/${item.auctionId}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-sunken sm:grid-cols-[minmax(0,1fr)_6rem_minmax(0,9rem)_8rem] sm:px-5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <AssetMark code={code} size={28} />
                      <span className="truncate font-semibold">
                        {code} · {days(item.termDays)}
                      </span>
                    </span>
                    <span className="tabular justify-self-end font-semibold sm:justify-self-start">
                      {pct(item.rateTick)}
                    </span>
                    <span className="tabular text-small text-ink-2">
                      {usdc(BigInt(item.matched), 0)}
                    </span>
                    <span className="text-small text-ink-2">{utcDay(Number(item.revealEnd))}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function priceNow(sale: Sale, series: Series | undefined, now: number) {
  if (series === undefined || now === 0) return null;
  if (series.params.oracle !== TESTNET.contracts.oracleGuard) return null;
  return salePriceAt(
    { top: BigInt(sale.top), started: Number(sale.started) },
    {
      cutBps: series.params.liquidation.cut_bps,
      step: BigInt(series.params.liquidation.step),
      tail: BigInt(series.params.liquidation.tail),
      cuspBps: series.params.liquidation.cusp_bps,
    },
    now
  );
}

type SaleFilter = "open" | "closed" | "all";

const SALE_FILTERS = [
  { value: "open", text: "Open" },
  { value: "closed", text: "Finished" },
  { value: "all", text: "All" },
] as const;

export function LiquidationsScreen() {
  const now = useClock();
  const [filter, setFilter] = useState<SaleFilter>("open");
  const query = useQuery({
    queryKey: deskKeys.sales(),
    queryFn: readSales,
    refetchInterval: 15_000,
  });
  if (query.isPending) return <Loading label="Reading collateral sales" />;
  if (query.isError) return <Unavailable what="Collateral sales" />;
  const { breaker, sales, series } = query.data;
  const open = sales.filter((item) => item.open);
  const closed = sales.filter((item) => !item.open);
  const shortfall = closed.reduce((sum, item) => sum + BigInt(item.shortfall ?? "0"), BigInt(0));
  const recovered = closed.reduce((sum, item) => sum + BigInt(item.target), BigInt(0)) - shortfall;
  const list = (filter === "open" ? open : filter === "closed" ? closed : sales)
    .slice()
    .sort((a, b) => Number(b.started) - Number(a.started));
  const allowed = breaker <= 0;
  const state = breakerState(breaker);
  return (
    <div className="flex flex-col gap-6">
      <div
        className={`flex items-start gap-4 border p-5 ${allowed ? "border-rule bg-raised" : "border-warn bg-raised"}`}
      >
        <span
          className={`grid size-10 shrink-0 place-items-center border ${allowed ? "border-gain text-gain" : "border-warn text-warn"}`}
        >
          {allowed ? (
            <ShieldCheck className="size-5" {...ICON} />
          ) : (
            <Ban className="size-5" {...ICON} />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{state.label}</p>
          <p className="text-small text-ink-2">
            {state.detail}
            {allowed
              ? " Anyone can start a sale on a loan below its maintenance level, or one not repaid in time, and earn the starter share."
              : ""}
          </p>
        </div>
      </div>
      <Tiles>
        <Tile
          Icon={Hourglass}
          label="Open sales"
          value={formatInteger(open.length)}
          detail="Price steps down until bought"
        />
        <Tile
          Icon={CircleCheck}
          label="Finished"
          value={formatInteger(closed.length)}
          detail="Bought or ended"
        />
        <Tile
          Icon={Sigma}
          label="Recovered"
          value={usdc(recovered > BigInt(0) ? recovered : BigInt(0), 0)}
          detail="Repaid to lenders"
        />
        <Tile
          Icon={TrendingDown}
          label="Shortfall"
          value={usdc(shortfall, 0)}
          detail="Debt the sales did not cover"
        />
      </Tiles>
      <Chips label="Sales" options={SALE_FILTERS} value={filter} onChange={setFilter} />
      <Panel id="sales" title="Collateral sales" note={`${formatInteger(list.length)} shown`}>
        {list.length === 0 ? (
          <Empty
            icon={ShieldCheck}
            title={filter === "open" ? "No sale is open." : "No sales yet."}
          >
            Every loan is above its maintenance level, or has been repaid.
          </Empty>
        ) : (
          <ul className="flex flex-col">
            {list.map((item) => {
              const found = series.get(item.seriesId);
              const code = tokenOf(found?.params.collateral_token ?? "").code;
              const decimals = found?.params.collateral_decimals ?? 7;
              const price = item.open ? priceNow(item, found, now) : null;
              return (
                <li
                  key={`${item.seriesId}-${item.saleId}`}
                  className="border-b border-rule last:border-b-0"
                >
                  <Link
                    href={`/desk/sales/${item.seriesId}/${item.saleId}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-sunken sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:px-5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <AssetMark code={code} size={32} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">
                          {fixedPoint(BigInt(item.lot), decimals, 2)} {code}
                        </span>
                        <span className="mono-87 font-mono text-[11px] text-ink-2">
                          Loan {item.seriesId} · sale {item.saleId}
                        </span>
                      </span>
                    </span>
                    <span className="justify-self-end sm:order-last">
                      <Tag tone={item.open ? (price?.needsRestart ? "warn" : "accent") : "plain"}>
                        {item.open ? (price?.needsRestart ? "Needs restart" : "Open") : "Finished"}
                      </Tag>
                    </span>
                    <span className="tabular text-small">
                      <span className="text-ink-2">Debt </span>
                      {usdc(BigInt(item.debt), 2)}
                    </span>
                    <span className="tabular text-small">
                      <span className="text-ink-2">{item.open ? "Price now " : "Started "}</span>
                      {item.open
                        ? price === null
                          ? "—"
                          : `${fixedPoint(price.value, PRICE_DECIMALS, 4)} USDC`
                        : utcDay(Number(item.started))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

type Kind = "orders" | "outcomes" | "sales";

const EVENTS: Record<string, { text: string; Icon: LucideIcon; kind: Kind; tone: Tone }> = {
  AuctionCreated: { text: "Auction created", Icon: CalendarPlus, kind: "outcomes", tone: "plain" },
  ScheduledAuctionOpened: {
    text: "Opened on its calendar",
    Icon: CalendarPlus,
    kind: "outcomes",
    tone: "plain",
  },
  Committed: { text: "Sealed order placed", Icon: Lock, kind: "orders", tone: "accent" },
  CommitCancelled: { text: "Order cancelled", Icon: XCircle, kind: "orders", tone: "plain" },
  Revealed: { text: "Order revealed", Icon: Eye, kind: "orders", tone: "accent" },
  Voided: { text: "Order set aside: collateral short", Icon: Ban, kind: "orders", tone: "warn" },
  AuctionCleared: { text: "Auction cleared", Icon: CircleCheck, kind: "outcomes", tone: "good" },
  AuctionFailed: { text: "Auction did not clear", Icon: XCircle, kind: "outcomes", tone: "bad" },
  AuctionCancelled: { text: "Auction cancelled", Icon: Ban, kind: "outcomes", tone: "plain" },
  Settled: { text: "Order settled", Icon: CircleCheck, kind: "outcomes", tone: "good" },
  Refunded: { text: "Order refunded", Icon: Undo2, kind: "outcomes", tone: "plain" },
  SaleStarted: { text: "Collateral sale started", Icon: TrendingDown, kind: "sales", tone: "warn" },
};

function describeEvent(event: string) {
  return (
    EVENTS[event] ?? {
      text: event.replace(/([a-z])([A-Z])/g, "$1 $2"),
      Icon: RotateCcw,
      kind: "outcomes" as Kind,
      tone: "plain" as Tone,
    }
  );
}

function detailOf(entry: FeedEntry): string | null {
  if (entry.event === "AuctionCleared" && entry.auction?.rateTick != null) {
    const matched =
      entry.auction.matched === null ? "" : `, ${usdc(BigInt(entry.auction.matched), 0)} matched`;
    return `at ${pct(entry.auction.rateTick)}${matched}`;
  }
  if (entry.sale !== null) return `${usdc(BigInt(entry.sale.debt), 2)} of debt`;
  return null;
}

function ago(seconds: number, now: number): string {
  const gap = Math.max(0, now - seconds);
  if (gap < 60) return "just now";
  if (gap < 3_600) return `${Math.floor(gap / 60)} min ago`;
  if (gap < 86_400) return `${Math.floor(gap / 3_600)} h ago`;
  return utcDay(seconds);
}

type FeedFilter = "all" | Kind;

const FEED_FILTERS = [
  { value: "all", text: "Everything" },
  { value: "orders", text: "Orders" },
  { value: "outcomes", text: "Outcomes" },
  { value: "sales", text: "Sales" },
] as const;

const PAGE = 40;

export function MarketActivityScreen() {
  const now = useClock();
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [shown, setShown] = useState(PAGE);
  const query = useQuery({ queryKey: deskKeys.feed(), queryFn: readFeed, refetchInterval: 20_000 });
  if (query.isPending) return <Loading label="Reading what is happening on Usance" />;
  if (query.isError) return <Unavailable what="Market activity" />;
  const { entries, status } = query.data;
  const day = now - 86_400;
  const lastDay = entries.filter((entry) => entry.closedAt >= day);
  const list = entries.filter(
    (entry) => filter === "all" || describeEvent(entry.event).kind === filter
  );
  return (
    <div className="flex flex-col gap-6">
      <Tiles>
        <Tile
          Icon={Lock}
          label="Orders, 24 h"
          value={formatInteger(lastDay.filter((e) => e.event === "Committed").length)}
          detail="Sealed orders placed"
        />
        <Tile
          Icon={Eye}
          label="Reveals, 24 h"
          value={formatInteger(lastDay.filter((e) => e.event === "Revealed").length)}
          detail="Rates opened after orders closed"
        />
        <Tile
          Icon={CircleCheck}
          label="Cleared, 24 h"
          value={formatInteger(lastDay.filter((e) => e.event === "AuctionCleared").length)}
          detail="Auctions that set a rate"
        />
        <Tile
          Icon={TrendingDown}
          label="Sales, 24 h"
          value={formatInteger(lastDay.filter((e) => e.event === "SaleStarted").length)}
          detail="Collateral put up for sale"
        />
      </Tiles>
      <Chips
        label="Show"
        options={FEED_FILTERS}
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setShown(PAGE);
        }}
      />
      <Panel
        id="feed"
        title="What is happening on Usance"
        note={
          status.nextLedger === null
            ? "The 12 newest auctions and every collateral sale"
            : `The 12 newest auctions and every sale, current to ledger ${formatInteger(status.nextLedger - 1)}`
        }
      >
        {list.length === 0 ? (
          <Empty icon={Clock} title="Nothing here yet.">
            Activity appears as orders are placed, revealed and settled.
          </Empty>
        ) : (
          <ol className="flex flex-col">
            {list.slice(0, shown).map((entry) => {
              const { text, Icon, tone } = describeEvent(entry.event);
              const code = entry.auction ? tokenOf(entry.auction.collateralToken).code : null;
              const detail = detailOf(entry);
              const href = entry.sale
                ? `/desk/sales/${entry.sale.seriesId}/${entry.sale.saleId}`
                : entry.auction
                  ? `/desk/history/${entry.auction.id}`
                  : null;
              const toneClass =
                tone === "good"
                  ? "text-gain"
                  : tone === "bad"
                    ? "text-loss"
                    : tone === "warn"
                      ? "text-warn"
                      : tone === "accent"
                        ? "text-link"
                        : "text-ink-2";
              return (
                <li
                  key={entry.key}
                  className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule px-4 py-3 last:border-b-0 sm:px-5"
                >
                  <span
                    className={`grid size-9 place-items-center border border-rule ${toneClass}`}
                  >
                    <Icon className="size-4" {...ICON} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">
                      {text}
                      {detail ? <span className="font-normal text-ink-2"> {detail}</span> : null}
                    </span>
                    <span className="truncate text-small text-ink-2">
                      {href ? (
                        <Link href={href} className="hover:text-link hover:underline">
                          {code ? `${code} · ${days(entry.auction?.termDays ?? 0)} · ` : ""}
                          {entry.sale
                            ? `Loan ${entry.sale.seriesId}, sale ${entry.sale.saleId}`
                            : `Auction ${entry.auction?.id}`}
                        </Link>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-small text-ink-2">
                    <time
                      dateTime={new Date(entry.closedAt * 1000).toISOString()}
                      title={utcTime(entry.closedAt)}
                    >
                      {now === 0 ? utcDay(entry.closedAt) : ago(entry.closedAt, now)}
                    </time>
                    {entry.txHash ? (
                      <a
                        href={`${TESTNET.explorer}/tx/${entry.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="grid size-7 place-items-center hover:bg-sunken hover:text-ink"
                      >
                        <ArrowUpRight className="size-4" {...ICON} />
                        <span className="sr-only">Open this transaction in the block explorer</span>
                      </a>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {list.length > shown ? (
          <div className="border-t border-rule px-4 py-3 sm:px-5">
            <button
              type="button"
              onClick={() => setShown(shown + PAGE)}
              className="inline-flex h-9 items-center gap-2 border border-rule-strong px-3.5 text-small font-semibold hover:bg-sunken"
            >
              Show {Math.min(PAGE, list.length - shown)} more
            </button>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
