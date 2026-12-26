"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, utcTime } from "@/lib/format";
import { marketName, nextDeadline, splitAuctions } from "./describe";
import { Freshness } from "./HistoryState";
import { phaseOf, toRow } from "./map";
import { amount, Empty, Heading, PhaseTag, rate, Vital, Vitals } from "./parts";
import { auctionsQuery, currentTo, OPEN_AUCTIONS_EVERY } from "./queries";
import type { AuctionRow, Phase } from "./types";
import { useNow } from "./useNow";

type Row = AuctionRow & { phase: Phase };

function Market({ row }: { row: Row }) {
  return (
    <span className="flex items-center gap-3">
      <AssetMark code={row.collateral.code} size={28} />
      <span className="flex flex-col">
        <Link
          href={`/auctions/${row.id}`}
          className="font-semibold underline-offset-4 hover:text-link hover:underline"
        >
          {marketName(row)}
        </Link>
        <span className="mono-87 font-mono text-[11px] text-ink-2">
          Auction {row.id}
          {row.listed ? "" : " · test run"}
        </span>
      </span>
    </span>
  );
}

function LiveTable({ rows }: { rows: Row[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-rule-strong text-small text-ink-2">
          <th scope="col" className="py-3 pr-4 font-semibold">
            Market
          </th>
          <th scope="col" className="py-3 pr-4 font-semibold max-sm:hidden">
            Phase
          </th>
          <th scope="col" className="py-3 pr-4 font-semibold">
            Time left
          </th>
          <th scope="col" className="py-3 font-semibold max-md:hidden">
            Reveals close
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const deadline = nextDeadline(row);
          return (
            <tr key={row.id} className="border-b border-rule">
              <th scope="row" className="py-4 pr-4 font-normal">
                <Market row={row} />
              </th>
              <td className="py-4 pr-4 max-sm:hidden">
                <PhaseTag phase={row.phase} />
              </td>
              <td className="py-4 pr-4">
                {deadline ? (
                  <span className="flex flex-col gap-1">
                    <span className="text-small text-ink-2">{deadline.label}</span>
                    <span className="text-[1.0625rem] font-semibold">
                      <Countdown opensAt={deadline.at} done="Moving to the next step" />
                    </span>
                  </span>
                ) : (
                  <span className="text-small text-ink-2">Waiting for the clearing call</span>
                )}
              </td>
              <td className="py-4 text-small text-ink-2 max-md:hidden">{utcTime(row.revealEnd)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function PastTable({ rows }: { rows: Row[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-rule-strong text-small text-ink-2">
          <th scope="col" className="py-3 pr-4 font-semibold">
            Market
          </th>
          <th scope="col" className="py-3 pr-4 font-semibold">
            Outcome
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold">
            Rate
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold max-sm:hidden">
            Matched
          </th>
          <th scope="col" className="py-3 font-semibold max-md:hidden">
            Reveals closed
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b border-rule">
            <th scope="row" className="py-4 pr-4 font-normal">
              <Market row={row} />
            </th>
            <td className="py-4 pr-4">
              <PhaseTag phase={row.phase} />
            </td>
            <td className="tabular py-4 pr-4 text-right text-[1.0625rem] font-semibold">
              {row.rateBp === null ? <span className="text-ink-2">None</span> : rate(row.rateBp)}
            </td>
            <td className="tabular py-4 pr-4 text-right max-sm:hidden">
              {row.matched === null ? (
                <span className="text-ink-2">None</span>
              ) : (
                amount(row.matched, row.purchase)
              )}
            </td>
            <td className="py-4 text-small text-ink-2 max-md:hidden">{utcTime(row.revealEnd)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AuctionsLive({ serverNow }: { serverNow: number }) {
  const now = useNow(serverNow);
  const query = useQuery({ ...auctionsQuery, refetchInterval: OPEN_AUCTIONS_EVERY });
  if (query.data === undefined) {
    return null;
  }
  const rows: Row[] = query.data.auctions.map((summary) => {
    const row = toRow(summary);
    return { ...row, phase: phaseOf(row, now) };
  });
  const { live, past } = splitAuctions(rows);
  const cleared = rows.filter((row) => row.phase === "Cleared");
  const matched = cleared.reduce((sum, row) => sum + (row.matched ?? BigInt(0)), BigInt(0));
  return (
    <div className="flex flex-col gap-20">
      <Vitals>
        <Vital
          label="Auctions"
          value={rows.length}
          detail="Created on the auction contract so far"
        />
        <Vital label="Open now" value={live.length} detail="Taking orders, revealing or clearing" />
        <Vital label="Cleared" value={cleared.length} detail="Set one rate and started loans" />
        <Vital
          label="Lent, in USDC"
          value={fixedPoint(matched, 7, 0)}
          detail="Matched across every cleared auction"
        />
      </Vitals>

      <section aria-labelledby="open-heading" className="flex flex-col gap-6">
        <Heading
          id="open-heading"
          title="Open now"
          note="Each order's rate stays sealed until the reveal. Times come from the contract, in UTC."
        />
        {live.length === 0 ? (
          <Empty title="No auction is open right now.">
            Auctions open on each market&apos;s calendar. The next one appears here as soon as it is
            created on the contract.
          </Empty>
        ) : (
          <LiveTable rows={live} />
        )}
      </section>

      <section aria-labelledby="past-heading" className="flex flex-col gap-6">
        <Heading
          id="past-heading"
          title="Past auctions"
          note="Newest first. An auction that did not clear returned every deposit and bond."
        />
        {past.length === 0 ? (
          <Empty title="No auction has finished yet.">
            When the first auction clears or fails, its outcome, rate and matched amount are listed
            here.
          </Empty>
        ) : (
          <PastTable rows={past} />
        )}
        <Freshness
          currentTo={currentTo(query.data.status)}
          every="30 seconds"
          failing={query.isRefetchError}
        />
      </section>
    </div>
  );
}
