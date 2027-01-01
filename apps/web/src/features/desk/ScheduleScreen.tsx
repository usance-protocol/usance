"use client";

import type { AuctionSummary } from "@usance/api-schema";
import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { formatInteger, utcTime } from "@/lib/format";
import { phaseOf, type Phase } from "@/lib/phase";
import { calendarFile, type CalendarEvent } from "./ics";
import { myDates, nextOpening, openingsByTerm, rowsOf, type ScheduleRow } from "./schedule";
import { cadence, maturityOf, repayUntil, slotsBetween, type ScheduledSlot } from "./slots";
import { days, Empty, ICON, Panel, Skeleton, Stat, Stats, Tag, TextLink, type Tone } from "./ui";
import { useClock } from "./useClock";
import { useMyDates, useSchedule } from "./useSchedule";
import { useWallet } from "./wallet/useWallet";

const DAY = 86_400;
const SITE = "https://usance-p.vercel.app";

const LOCAL = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const SHORT_UTC = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});
const short = (seconds: number) => SHORT_UTC.format(new Date(seconds * 1000));
const DAY_LABEL = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});

function When({ at, now }: { at: number; now: number }) {
  if (now === 0) return <span>{utcTime(at)}</span>;
  return (
    <span className="flex flex-col">
      <span>{LOCAL.format(new Date(at * 1000))}</span>
      <span className="mono-87 font-mono text-[11px] text-ink-2">{utcTime(at)}</span>
    </span>
  );
}

const PHASE: Record<Phase, { label: string; tone: Tone }> = {
  Pending: { label: "Opens soon", tone: "plain" },
  Commit: { label: "Taking orders", tone: "accent" },
  Reveal: { label: "Revealing", tone: "warn" },
  Clearable: { label: "Clearing", tone: "warn" },
  Cleared: { label: "Cleared", tone: "good" },
  Failed: { label: "Did not clear", tone: "bad" },
  Cancelled: { label: "Cancelled", tone: "plain" },
};

function slotLabel(slot: ScheduledSlot, auction: AuctionSummary | undefined, now: number) {
  if (slot.state === "opened" && auction !== undefined) {
    return PHASE[
      phaseOf(
        {
          status: auction.status,
          commitStart: Number(auction.commitStart),
          commitEnd: Number(auction.commitEnd),
          revealEnd: Number(auction.revealEnd),
        },
        now
      )
    ];
  }
  if (slot.state === "opening") return { label: "Opening now", tone: "accent" as Tone };
  if (slot.state === "missed") return { label: "Not opened", tone: "plain" as Tone };
  if (slot.state === "paused") return { label: "Market paused", tone: "warn" as Tone };
  return { label: "Planned", tone: "plain" as Tone };
}

function eventsFor(row: ScheduleRow, slot: ScheduledSlot): CalendarEvent[] {
  const name = `${row.code}, ${days(row.term)}`;
  const uid = `usance-${row.calendar.scheduleId}-${slot.slot}`;
  return [
    {
      uid: `${uid}-orders@usance-p.vercel.app`,
      start: slot.commitStart,
      end: slot.commitEnd,
      summary: `Usance: ${name} auction takes orders`,
      description: `Sealed lending and borrowing orders for the ${name} market. Rates are revealed until ${utcTime(slot.revealEnd)}, then the auction clears.`,
      url: `${SITE}/desk/schedule`,
    },
  ];
}

function download(name: string, events: CalendarEvent[], now: number) {
  const blob = new Blob([calendarFile(events, now)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function AddToCalendar({
  name,
  events,
  now,
  label,
}: {
  name: string;
  events: CalendarEvent[];
  now: number;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => download(name, events, now || Math.floor(Date.now() / 1000))}
      className="inline-flex h-9 items-center gap-1.5 border border-rule-strong px-3 text-small font-semibold hover:bg-sunken"
    >
      <CalendarPlus aria-hidden="true" className="size-3.5" {...ICON} />
      Add to calendar<span className="sr-only">: {label}</span>
    </button>
  );
}

function NowAndNext({
  rows,
  auctions,
  now,
}: {
  rows: ScheduleRow[];
  auctions: AuctionSummary[];
  now: number;
}) {
  const at = now;
  const open = auctions
    .filter(
      (auction) =>
        auction.status === "Open" &&
        Number(auction.commitStart) <= at &&
        at < Number(auction.commitEnd)
    )
    .filter((auction) =>
      rows.some(
        (row) =>
          row.calendar.schedule.collateral_token === auction.collateralToken &&
          row.term === auction.termDays
      )
    )
    .sort((a, b) => Number(a.commitEnd) - Number(b.commitEnd) || a.termDays - b.termDays);
  const byTerm = openingsByTerm(rows, at);
  return (
    <Panel
      id="now-heading"
      title="Now and next"
      note="Auctions taking orders now, then the next opening of each market"
    >
      {open.length === 0 ? (
        <Empty title="No auction is taking orders right now.">
          The next openings are below. Every market opens on its calendar; times are shown in your
          time zone and in UTC.
        </Empty>
      ) : (
        <ul className="divide-y divide-rule">
          {open.map((auction) => {
            const code = tokenOf(auction.collateralToken).code;
            return (
              <li
                key={auction.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <AssetMark code={code} size={32} />
                  <div className="flex flex-col">
                    <span className="font-semibold">
                      {code} · {days(auction.termDays)}
                    </span>
                    <span className="text-small text-ink-2">
                      Auction {formatInteger(auction.id)}, orders close in{" "}
                      <span className="tabular font-semibold text-ink">
                        <Countdown opensAt={Number(auction.commitEnd)} done="now" />
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={`/desk/lend/${auction.id}`} size="sm" tone="primary">
                    Lend
                  </ButtonLink>
                  <ButtonLink href={`/desk/borrow/${auction.id}`} size="sm" tone="ink">
                    Borrow
                  </ButtonLink>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-rule">
        <h3 className="px-4 pt-4 font-mono text-label tracking-[0.08em] text-ink-2 uppercase sm:px-5">
          Next openings
        </h3>
        <ul className="grid grid-cols-1 md:grid-cols-3">
          {byTerm.map(({ term, at: opensAt, openings }) => (
            <li key={term} className="flex flex-col gap-3 px-4 py-4 sm:px-5">
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{term}-day loans</span>
                <span className="text-small text-ink-2">
                  {openings[0] ? cadence(openings[0].row.calendar) : null}
                </span>
              </div>
              <span className="text-small">
                <When at={opensAt} now={now} />
              </span>
              <span className="text-small text-ink-2">
                Opens in{" "}
                <span className="tabular font-semibold text-ink">
                  <Countdown opensAt={opensAt} done="opening" />
                </span>{" "}
                for {openings.map((item) => item.row.code).join(", ")}
              </span>
              <div>
                <AddToCalendar
                  name={`usance-${term}-day-auctions.ics`}
                  events={openings.flatMap((item) => eventsFor(item.row, item.slot))}
                  now={now}
                  label={`${days(term)} auctions`}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

function Week({
  rows,
  auctions,
  now,
}: {
  rows: ScheduleRow[];
  auctions: AuctionSummary[];
  now: number;
}) {
  const at = now;
  const from = Math.floor(at / DAY) * DAY;
  const to = from + 7 * DAY;
  const pos = (t: number) => `${((Math.min(Math.max(t, from), to) - from) / (7 * DAY)) * 100}%`;
  const span = (a: number, b: number) =>
    `${((Math.min(Math.max(b, from), to) - Math.min(Math.max(a, from), to)) / (7 * DAY)) * 100}%`;
  const lines = rows.map((row) => ({
    row,
    slots: slotsBetween(row.calendar, { now: at, from, to, paused: row.market?.paused ?? false }),
  }));
  return (
    <Panel
      id="week-heading"
      title="This week"
      note="Each market's order window (blue) and reveal window (amber), in UTC. A slot shows as planned until its auction is opened on chain."
    >
      <div className="hidden px-5 py-5 md:block">
        <div className="grid grid-cols-[9rem_1fr] gap-x-4">
          <span />
          <div className="relative grid grid-cols-7 border-b border-rule pb-2">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <span key={d} className="mono-87 font-mono text-[11px] text-ink-2 uppercase">
                {DAY_LABEL.format(new Date((from + d * DAY) * 1000))}
              </span>
            ))}
          </div>
          {lines.map(({ row, slots }, rowIndex) => (
            <div key={row.calendar.scheduleId} className="contents">
              <span className="flex items-center gap-2 border-b border-rule py-2.5 text-small font-semibold">
                <AssetMark code={row.code} size={20} />
                {row.code} · {row.term}d
              </span>
              <div className="relative border-b border-rule">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <span
                    key={d}
                    className="absolute inset-y-0 w-px bg-rule"
                    style={{ left: `${(d / 7) * 100}%` }}
                  />
                ))}
                {slots.map((slot) => {
                  const solid = slot.state === "opened";
                  const faded = slot.state === "missed" || slot.state === "paused";
                  const label = slotLabel(
                    slot,
                    auctions.find((item) => item.id === slot.auctionId),
                    at
                  );
                  const left = Math.max(slot.commitStart, from);
                  const right = Math.min(slot.revealEnd, to);
                  if (right <= left) return null;
                  const whole = right - left;
                  const ordersPart = Math.max(0, Math.min(slot.commitEnd, to) - left) / whole;
                  const maturity = maturityOf(slot.revealEnd, row.term);
                  const late = (left - from) / (7 * DAY) > 0.6;
                  const title = `${row.code}, ${days(row.term)}${slot.auctionId !== null ? `, auction ${slot.auctionId}` : ""}: ${label.label}. Orders ${utcTime(slot.commitStart)} to ${utcTime(slot.commitEnd)}; reveal until ${utcTime(slot.revealEnd)}; loans mature ${utcTime(maturity)}.`;
                  return (
                    <button
                      key={slot.slot}
                      type="button"
                      aria-label={title}
                      className="group absolute top-2 bottom-2 flex focus-visible:z-20 hover:z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      style={{ left: pos(left), width: span(left, right) }}
                    >
                      <span
                        className={`h-full ${faded ? "bg-ink-3/25" : solid ? "bg-accent" : "border border-accent bg-accent/15"}`}
                        style={{ width: `${ordersPart * 100}%` }}
                      />
                      <span
                        className={`h-full flex-1 ${faded ? "bg-ink-3/15" : solid ? "bg-warn/70" : "border border-warn bg-warn/15"}`}
                      />
                      <span
                        role="tooltip"
                        className={`pointer-events-none invisible absolute ${rowIndex < lines.length / 2 ? "top-full mt-2" : "bottom-full mb-2"} w-72 border border-rule-strong bg-raised p-3 text-left opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 ${late ? "right-0" : "left-0"}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-small font-semibold text-ink">
                            {row.code} · {days(row.term)}
                          </span>
                          <Tag tone={label.tone}>{label.label}</Tag>
                        </span>
                        {slot.auctionId !== null ? (
                          <span className="mt-1 block font-mono text-[11px] text-ink-2">
                            Auction {formatInteger(slot.auctionId)}
                          </span>
                        ) : null}
                        <span className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1.5 text-[12.5px] text-ink">
                          <span className="text-ink-2">Orders</span>
                          <span>
                            {LOCAL.format(new Date(slot.commitStart * 1000))} to{" "}
                            {LOCAL.format(new Date(slot.commitEnd * 1000))}
                            <span className="block font-mono text-[11px] text-ink-2">
                              {short(slot.commitStart)} to {short(slot.commitEnd)} UTC
                            </span>
                          </span>
                          <span className="text-ink-2">Reveal</span>
                          <span>
                            Until {LOCAL.format(new Date(slot.revealEnd * 1000))}
                            <span className="block font-mono text-[11px] text-ink-2">
                              {short(slot.revealEnd)} UTC
                            </span>
                          </span>
                          <span className="text-ink-2">Matures</span>
                          <span>
                            {LOCAL.format(new Date(maturity * 1000))}
                            <span className="block font-mono text-[11px] text-ink-2">
                              {short(maturity)} UTC
                            </span>
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
                {at >= from && at <= to ? (
                  <span
                    className="absolute -top-1 -bottom-1 w-0.5 bg-loss"
                    style={{ left: pos(at) }}
                  />
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-small text-ink-2">
          <span className="inline-flex items-center gap-2">
            <span className="size-3 bg-accent" />
            Orders, opened
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 border border-accent bg-accent/15" />
            Orders, planned
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 bg-warn/70" />
            Reveal
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 bg-ink-3/25" />
            Not opened
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-0.5 bg-loss" />
            Now
          </span>
        </p>
      </div>
      <ul className="divide-y divide-rule md:hidden">
        {lines.flatMap(({ row, slots }) =>
          slots
            .filter((slot) => slot.revealEnd >= at)
            .slice(0, 2)
            .map((slot) => {
              const label = slotLabel(
                slot,
                auctions.find((item) => item.id === slot.auctionId),
                at
              );
              return (
                <li
                  key={`${row.calendar.scheduleId}-${slot.slot}-m`}
                  className="flex flex-col gap-1.5 px-4 py-3"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold">
                      {row.code} · {days(row.term)}
                    </span>
                    <Tag tone={label.tone}>{label.label}</Tag>
                  </span>
                  <span className="text-small text-ink-2">
                    Orders {short(slot.commitStart)} to {short(slot.commitEnd)} UTC
                  </span>
                </li>
              );
            })
        )}
      </ul>
    </Panel>
  );
}

function Markets({
  rows,
  auctions,
  now,
}: {
  rows: ScheduleRow[];
  auctions: AuctionSummary[];
  now: number;
}) {
  const at = now;
  return (
    <Panel
      id="markets-heading"
      title="Markets"
      note="How often each market runs, and its next openings"
    >
      <ul className="grid grid-cols-1 gap-px bg-rule md:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => {
          const paused = row.market?.paused ?? false;
          const coming = slotsBetween(row.calendar, {
            now: at,
            from: at,
            to: at + 30 * DAY,
            paused,
          });
          const current = coming.find((slot) => slot.commitStart <= at && at < slot.revealEnd);
          const upcoming = coming.filter((slot) => slot.commitStart > at).slice(0, 3);
          const auction = current
            ? auctions.find((item) => item.id === current.auctionId)
            : undefined;
          const label = current ? slotLabel(current, auction, at) : null;
          const taking = label?.label === "Taking orders" && auction !== undefined;
          return (
            <li key={row.calendar.scheduleId} className="flex flex-col gap-4 bg-raised p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AssetMark code={row.code} size={32} />
                  <div className="flex flex-col">
                    <span className="font-semibold">
                      {row.code} · {days(row.term)}
                    </span>
                    <span className="text-small text-ink-2">
                      {paused ? "Paused by governance" : cadence(row.calendar)}
                    </span>
                  </div>
                </div>
                {label ? <Tag tone={label.tone}>{label.label}</Tag> : null}
              </div>
              <ol className="flex flex-col gap-2 text-small">
                {upcoming.map((slot) => (
                  <li
                    key={slot.slot}
                    className="flex items-baseline justify-between gap-3 border-b border-rule pb-2 last:border-b-0"
                  >
                    <When at={slot.commitStart} now={now} />
                    <span className="text-ink-2">
                      {slot.state === "paused" ? "Paused" : "Orders open"}
                    </span>
                  </li>
                ))}
                {upcoming.length === 0 ? (
                  <li className="text-ink-2">No more slots on this calendar.</li>
                ) : null}
              </ol>
              {upcoming[0] && row.market ? (
                <p className="text-small text-ink-2">
                  A loan from the next one matures{" "}
                  {utcTime(maturityOf(upcoming[0].revealEnd, row.term))}; repay by{" "}
                  {utcTime(
                    repayUntil(
                      maturityOf(upcoming[0].revealEnd, row.term),
                      Number(row.market.terms.repurchase_window)
                    )
                  )}
                  .
                </p>
              ) : null}
              {taking && auction ? (
                <div className="mt-auto flex gap-2">
                  <ButtonLink href={`/desk/lend/${auction.id}`} size="sm" tone="primary" full>
                    Lend
                  </ButtonLink>
                  <ButtonLink href={`/desk/borrow/${auction.id}`} size="sm" tone="ink" full>
                    Borrow
                  </ButtonLink>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function MyDates({ address, now }: { address: string; now: number }) {
  const { history, series } = useMyDates(address);
  if (history.isPending) return <Skeleton className="h-40" />;
  if (history.isError) {
    return (
      <Panel id="mine-heading" title="Your dates">
        <Empty title="Your account could not be read just now.">
          The history API did not answer. It retries every minute.
        </Empty>
      </Panel>
    );
  }
  const account = history.data.account;
  const mine = myDates(account, series.data ?? []).map((item) => ({
    ...item,
    note:
      item.kind === "repay"
        ? `Matures ${utcTime(item.maturity)}. Repay before the window closes to get your collateral back.`
        : "Principal plus interest, once the repayment window closes.",
  }));
  return (
    <Panel
      id="mine-heading"
      title="Your dates"
      note="Loans to repay and claims to redeem for the connected wallet"
    >
      {series.isPending && account.obligations.length + account.claims.length > 0 ? (
        <Skeleton className="m-5 h-16" />
      ) : mine.length === 0 ? (
        <Empty title="No dates yet.">
          When you borrow or lend in an auction that clears, your repayment and redemption dates
          appear here.
        </Empty>
      ) : (
        <ul className="divide-y divide-rule">
          {mine.map((item) => (
            <li
              key={item.key}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{item.what}</span>
                <span className="text-small">
                  <When at={item.at} now={now} />
                </span>
                <span className="text-small text-ink-2">{item.note}</span>
              </div>
              <AddToCalendar
                name={`usance-${item.key}.ics`}
                events={[
                  {
                    uid: `usance-${item.key}@usance-p.vercel.app`,
                    start: item.at - 3600,
                    end: item.at,
                    summary: `Usance: ${item.what}`,
                    description: item.note,
                    url: `${SITE}/desk`,
                  },
                ]}
                now={now}
                label={item.what}
              />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function HowItRuns({ rows }: { rows: ScheduleRow[] }) {
  const sample = rows[0];
  const first = sample?.calendar.schedule.first;
  const orders = first ? (Number(first.commit_end) - Number(first.commit_start)) / 3600 : null;
  const reveal = first ? (Number(first.reveal_end) - Number(first.commit_end)) / 3600 : null;
  const window = sample?.market ? Number(sample.market.terms.repurchase_window) / 3600 : 24;
  const steps = [
    [
      "Listed",
      "An auction can be opened from an hour before its orders start. Anyone can open it; Usance's keeper does it on time.",
    ],
    [
      "Orders",
      `${orders ?? 20} hours to place sealed orders. Your rate stays hidden; amounts are public.`,
    ],
    [
      "Reveal",
      `${reveal ?? 4} hours to reveal rates. Time-locked orders are revealed by the keeper; others reveal their own.`,
    ],
    [
      "Clear",
      "The contract finds the one rate where lending meets borrowing. Everyone matched gets it; unmatched orders get everything back.",
    ],
    ["Maturity", "The loan runs for its term from the end of the reveal window."],
    [
      "Repay",
      `Borrowers have ${window} hours after maturity to repay. Then lenders redeem their claims.`,
    ],
  ];
  return (
    <Panel
      id="how-heading"
      title="How an auction runs"
      action={<TextLink href="/docs/concepts/auction">Read more</TextLink>}
    >
      <ol className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 xl:grid-cols-3">
        {steps.map(([title, text], index) => (
          <li key={title} className="flex flex-col gap-1.5 bg-raised p-5">
            <span className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
              {String(index + 1).padStart(2, "0")} · {title}
            </span>
            <p className="text-small leading-[1.6]">{text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function ScheduleScreen() {
  const now = useClock();
  const wallet = useWallet();
  const query = useSchedule();
  if (query.isPending || now === 0) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Reading the schedule">
        <Skeleton className="h-28" />
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="border border-rule bg-raised">
        <Empty title="The schedule could not be read just now.">
          The history API did not answer. It retries every minute.
        </Empty>
      </div>
    );
  }
  const rows = rowsOf(query.data.calendars, query.data.markets);
  if (rows.length === 0) {
    return (
      <div className="border border-rule bg-raised">
        <Empty title="No market calendars yet.">
          Once governance adds a calendar to a market, its auctions appear here.
        </Empty>
      </div>
    );
  }
  const at = now;
  const live = rows.filter((row) => !row.calendar.ended);
  const ended = rows.filter((row) => row.calendar.ended);
  const taking = query.data.auctions.filter(
    (auction) =>
      auction.status === "Open" &&
      Number(auction.commitStart) <= at &&
      at < Number(auction.commitEnd)
  ).length;
  const soonest = live
    .map((row) => nextOpening(row, at))
    .filter((slot): slot is ScheduledSlot => slot !== undefined)
    .sort((a, b) => a.commitStart - b.commitStart)[0];
  const zone = now === 0 ? "UTC" : Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <Stats>
        <Stat
          label="Taking orders"
          value={taking}
          detail="Auctions open for sealed orders now"
          emphasis
        />
        <Stat
          label="Next opening"
          value={soonest ? <Countdown opensAt={soonest.commitStart} done="Opening" /> : "None"}
          detail={soonest ? utcTime(soonest.commitStart) : "No slot in the next 30 days"}
        />
        <Stat
          label="Markets"
          value={live.length}
          detail="Collateral and loan length pairs with a calendar"
        />
        <Stat label="Your time zone" value={zone} detail="Times show here and in UTC" />
      </Stats>
      <NowAndNext rows={live} auctions={query.data.auctions} now={now} />
      <Week rows={live} auctions={query.data.auctions} now={now} />
      <Markets rows={live} auctions={query.data.auctions} now={now} />
      {wallet.address !== null ? <MyDates address={wallet.address} now={now} /> : null}
      <HowItRuns rows={live} />
      {ended.length > 0 ? (
        <details className="border border-rule bg-raised">
          <summary className="cursor-pointer px-5 py-3.5 font-semibold">
            Ended calendars ({ended.length})
          </summary>
          <ul className="divide-y divide-rule border-t border-rule">
            {ended.map((row) => (
              <li key={row.calendar.scheduleId} className="px-5 py-3 text-small">
                {row.code} · {days(row.term)}: every slot used
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <p className="text-small text-ink-2">
        Read from the auction contract&apos;s calendars through the history API, every minute. See
        also{" "}
        <Link
          href="/desk/history"
          className="font-semibold text-link underline-offset-4 hover:underline"
        >
          auction history
        </Link>
        .
      </p>
    </div>
  );
}
