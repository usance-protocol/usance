import { IDLE, logged, type StepId, type TxStatus } from "./steps";

export interface LogEntry {
  id: string;
  label: string;
  at: number;
  step: StepId;
  status: TxStatus;
  hash: string | null;
  ledger: number | null;
  error: string | null;
}

const PREFIX = "usance-desk-activity:";
const KEEP = 200;
const EMPTY: readonly LogEntry[] = [];

const cache = new Map<string, readonly LogEntry[]>();
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch (error) {
    console.warn("browser storage is not available; activity will not survive a reload", error);
    return null;
  }
}

function isEntry(value: unknown): value is LogEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "id") === "string" &&
    typeof Reflect.get(value, "label") === "string" &&
    typeof Reflect.get(value, "at") === "number"
  );
}

function reachedWallet(entry: LogEntry): boolean {
  return logged({ ...IDLE, step: entry.step, status: entry.status });
}

export function readLog(address: string): readonly LogEntry[] {
  const known = cache.get(address);
  if (known !== undefined) return known;
  const raw = storage()?.getItem(PREFIX + address) ?? null;
  let entries: readonly LogEntry[] = EMPTY;
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      entries = Array.isArray(parsed) ? parsed.filter(isEntry).filter(reachedWallet) : EMPTY;
    } catch (error) {
      console.warn("the saved activity could not be read and was set aside", error);
    }
  }
  cache.set(address, entries);
  return entries;
}

function write(address: string, entries: readonly LogEntry[]) {
  const kept = entries.slice(0, KEEP);
  cache.set(address, kept);
  try {
    storage()?.setItem(PREFIX + address, JSON.stringify(kept));
  } catch (error) {
    console.warn("the activity could not be saved in this browser", error);
  }
  for (const listener of listeners) listener();
}

export function upsertLog(address: string, entry: LogEntry) {
  const rest = readLog(address).filter((item) => item.id !== entry.id);
  write(
    address,
    [entry, ...rest].sort((a, b) => b.at - a.at)
  );
}

export function subscribeLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function pending(entries: readonly LogEntry[]): LogEntry[] {
  return entries.filter(
    (entry) =>
      entry.hash !== null &&
      (entry.status === "working" || entry.status === "waiting") &&
      (entry.step === "send" || entry.step === "confirm" || entry.step === "record")
  );
}
