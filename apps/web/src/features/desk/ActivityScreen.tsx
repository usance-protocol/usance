"use client";

import { Activity, Download, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { TESTNET } from "@/config/testnet";
import { shortAddress, utcTime } from "@/lib/format";
import { readLog, subscribeLog, type LogEntry } from "./tx/log";
import { STEP_DOING, STEP_LABEL, type TxState } from "./tx/steps";
import { TxBar } from "./tx/TxProgress";
import { Empty, ICON, Skeleton, Tag, type Tone } from "./ui";
import { useConnect } from "./WalletControl";
import { useWallet } from "./wallet/useWallet";

const NONE: readonly LogEntry[] = [];
type Filter = "all" | "progress" | "done" | "failed";

function statusOf(entry: LogEntry): { label: string; tone: Tone; group: Filter } {
  if (entry.status === "done") return { label: "Done", tone: "good", group: "done" };
  if (entry.status === "failed") return { label: "Failed", tone: "bad", group: "failed" };
  return { label: STEP_LABEL[entry.step], tone: "accent", group: "progress" };
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function download(address: string, entries: readonly LogEntry[]) {
  const rows = [
    ["time_utc", "action", "status", "step", "ledger", "transaction", "error"],
    ...entries.map((entry) => [
      new Date(entry.at).toISOString(),
      entry.label,
      entry.status,
      entry.step,
      entry.ledger === null ? "" : String(entry.ledger),
      entry.hash ?? "",
      entry.error ?? "",
    ]),
  ];
  const blob = new Blob([`${rows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`], {
    type: "text/csv",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `usance-desk-activity-${address.slice(0, 6)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function asState(entry: LogEntry): TxState {
  return {
    step: entry.step,
    status: entry.status,
    error: entry.error,
    hash: entry.hash,
    ledger: entry.ledger,
    restore: false,
  };
}

export function ActivityScreen() {
  const wallet = useWallet();
  const connect = useConnect();
  const [filter, setFilter] = useState<Filter>("all");
  const address = wallet.address;
  const entries = useSyncExternalStore(
    subscribeLog,
    () => (address === null ? NONE : readLog(address)),
    () => NONE
  );
  if (wallet.status === "checking") return <Skeleton className="h-72" />;
  if (address === null) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6 sm:p-8">
        <p className="text-[1.25rem] font-semibold">Connect a wallet to see its activity.</p>
        <p className="max-w-[36rem] text-ink-2">
          Every transaction you send from the Desk is tracked here from signature to record, and
          keeps tracking after a reload.
        </p>
        <Button size="lg" onClick={connect}>
          <Wallet className="size-4" {...ICON} /> Connect wallet
        </Button>
      </div>
    );
  }
  const counts = {
    all: entries.length,
    progress: entries.filter((entry) => statusOf(entry).group === "progress").length,
    done: entries.filter((entry) => entry.status === "done").length,
    failed: entries.filter((entry) => entry.status === "failed").length,
  };
  const shown = entries.filter((entry) => filter === "all" || statusOf(entry).group === filter);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["progress", "In progress"],
              ["done", "Done"],
              ["failed", "Failed"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`flex h-10 items-center gap-2 border px-4 text-small font-semibold transition-colors ${filter === value ? "border-ink bg-ink text-ground" : "border-rule-strong hover:bg-sunken"}`}
            >
              {label}
              <span className="tabular opacity-70">{counts[value]}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={entries.length === 0}
          onClick={() => download(address, entries)}
          className="inline-flex h-10 items-center gap-2 border border-rule-strong px-4 text-small font-semibold hover:bg-sunken disabled:opacity-50"
        >
          <Download aria-hidden="true" className="size-4" {...ICON} /> Download CSV
        </button>
      </div>
      <section aria-label="Transactions" className="border border-rule bg-raised">
        {shown.length === 0 ? (
          <Empty
            icon={Activity}
            title={entries.length === 0 ? "No transactions yet." : "Nothing matches."}
          >
            {entries.length === 0 ? (
              <>
                Orders, repayments and vault moves you make on the Desk appear here. Start with the{" "}
                <Link href="/desk/lend" className="text-link underline">
                  open auctions
                </Link>
                .
              </>
            ) : (
              "Try another filter."
            )}
          </Empty>
        ) : (
          <ol className="flex flex-col">
            {shown.map((entry) => {
              const status = statusOf(entry);
              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-3 border-b border-rule px-4 py-4 last:border-b-0 sm:px-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold">{entry.label}</span>
                      <span className="text-small text-ink-2">
                        {utcTime(Math.floor(entry.at / 1000))}
                      </span>
                    </div>
                    <Tag tone={status.tone}>{status.label}</Tag>
                  </div>
                  <TxBar state={asState(entry)} />
                  <div className="flex flex-wrap items-center justify-between gap-3 text-small">
                    <span className={entry.status === "failed" ? "text-loss" : "text-ink-2"}>
                      {entry.status === "failed"
                        ? entry.error
                        : entry.status === "done"
                          ? `Confirmed${entry.ledger === null ? "" : ` in ledger ${entry.ledger}`} and recorded.`
                          : STEP_DOING[entry.step]}
                    </span>
                    {entry.hash !== null ? (
                      <a
                        href={`${TESTNET.explorer}/tx/${entry.hash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mono-87 font-mono text-[12px] text-link underline-offset-4 hover:underline"
                      >
                        {shortAddress(entry.hash, 8, 6)}
                        <span className="sr-only">, this transaction in the block explorer</span>
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <p className="text-small text-ink-2">
        Kept in this browser for this account; the newest 200 are kept.
      </p>
    </div>
  );
}
