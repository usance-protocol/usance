"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { explain } from "./errors";
import { pending, readLog, upsertLog, type LogEntry } from "./log";
import { waitConfirmed, waitRecorded } from "./network";
import { showTxToast } from "./TxToast";
import { IDLE, type TxState } from "./steps";

function stateOf(entry: LogEntry): TxState {
  return {
    ...IDLE,
    step: entry.step,
    status: entry.status,
    hash: entry.hash,
    ledger: entry.ledger,
    error: entry.error,
  };
}

async function resume(address: string, entry: LogEntry, onDone: () => void) {
  if (entry.hash === null) return;
  const save = (change: Partial<LogEntry>) => {
    const next = { ...entry, ...change };
    upsertLog(address, next);
    showTxToast(entry.id, entry.label, stateOf(next));
    return next;
  };
  try {
    let current = save({ step: "confirm", status: "working" });
    const ledger = entry.ledger ?? (await waitConfirmed(entry.hash));
    current = save({ ...current, step: "record", ledger });
    await waitRecorded(ledger);
    save({ ...current, status: "done" });
    onDone();
  } catch (error) {
    save({ status: "failed", error: explain(error, null) });
  }
}

export function useResume(address: string | null) {
  const queries = useQueryClient();
  useEffect(() => {
    if (address === null) return;
    for (const entry of pending(readLog(address))) {
      void resume(
        address,
        entry,
        () => void queries.invalidateQueries({ queryKey: ["desk", address] })
      );
    }
  }, [address, queries]);
}
