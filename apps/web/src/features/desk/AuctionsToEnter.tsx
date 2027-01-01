"use client";

import { useQuery } from "@tanstack/react-query";
import type { AuctionSummary } from "@usance/api-schema";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, formatInteger, utcTime } from "@/lib/format";
import { phaseOf, type Phase } from "@/lib/phase";
import { deskKeys, readOpenAuctions } from "./data";
import { days, Empty, Skeleton, Tag, TextLink, type Tone } from "./ui";
import { useClock } from "./useClock";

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

const FILTERS = ["All", ...TESTNET.terms.map((term) => `${term} days`)];

export function AuctionsToEnter({ side }: { side: "lend" | "borrow" }) {
  const now = useClock();
  const [filter, setFilter] = useState("All");
  const query = useQuery({
    queryKey: deskKeys.auctions(),
    queryFn: readOpenAuctions,
    refetchInterval: 30_000,
  });
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Reading auctions">
        {[0, 1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-20" />
        ))}
      </div>
    );
  }
  if (query.isError) {
    return (
      <Empty title="Auctions could not be read just now.">
        The history API did not answer. It retries every 30 seconds.
      </Empty>
    );
  }
  const list = query.data.auctions
    .filter((auction) => filter === "All" || `${auction.termDays} days` === filter)
    .sort((a, b) => Number(a.commitEnd) - Number(b.commitEnd) || a.termDays - b.termDays);
  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Loan length" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
            className={`h-10 border px-4 text-small font-semibold transition-colors ${filter === item ? "border-ink bg-ink text-ground" : "border-rule-strong hover:bg-sunken"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="border border-rule bg-raised">
          <Empty title="No auction matches.">
            Auctions open on each market&apos;s calendar. See when the next ones open, or clear the
            filter.
          </Empty>
          <div className="px-4 pb-6 sm:px-5">
            <TextLink href="/desk/schedule">See the schedule</TextLink>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 border-t border-l border-rule md:grid-cols-2 xl:grid-cols-3">
          {list.map((auction) => {
            const phase = phaseOf(times(auction), now === 0 ? Number(auction.commitStart) : now);
            const collateral = tokenOf(auction.collateralToken);
            const deadline =
              phase === "Commit"
                ? Number(auction.commitEnd)
                : phase === "Pending"
                  ? Number(auction.commitStart)
                  : Number(auction.revealEnd);
            return (
              <li
                key={auction.id}
                className="flex flex-col gap-5 border-r border-b border-rule bg-raised p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AssetMark code={collateral.code} size={36} />
                    <div className="flex flex-col">
                      <span className="text-[1.0625rem] font-semibold">
                        {collateral.code} · {days(auction.termDays)}
                      </span>
                      <span className="mono-87 font-mono text-[11px] text-ink-2">
                        Auction {formatInteger(auction.id)}
                      </span>
                    </div>
                  </div>
                  <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-small">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-ink-2">
                      {phase === "Commit"
                        ? "Orders close in"
                        : phase === "Pending"
                          ? "Opens in"
                          : "Reveals close in"}
                    </dt>
                    <dd className="tabular text-[1.125rem] font-semibold">
                      <Countdown opensAt={deadline} done="Moving on" />
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-ink-2">Reveals close</dt>
                    <dd>{utcTime(Number(auction.revealEnd))}</dd>
                  </div>
                </dl>
                <div className="mt-auto">
                  <ButtonLink
                    href={`/desk/${side}/${auction.id}`}
                    size="md"
                    full
                    arrow
                    tone={side === "lend" ? "primary" : "ink"}
                  >
                    {side === "lend" ? "Lend in this auction" : "Borrow in this auction"}
                  </ButtonLink>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-small text-ink-2">
        {fixedPoint(BigInt(query.data.auctions.length), 0, 0)} open across{" "}
        {TESTNET.collaterals.length} collaterals and {TESTNET.terms.length} loan lengths. Refreshes
        every 30 seconds.
      </p>
    </div>
  );
}
