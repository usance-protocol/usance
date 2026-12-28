import { z } from "zod";
import { noticesFor, type Notice, type Snapshot } from "./events";

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface Locks {
  request<T>(name: string, run: () => Promise<T>): Promise<T>;
}

export interface Prefs {
  on: boolean;
  dismissed: boolean;
}

const PREFIX = "usance-desk-notify:";
const SEEN_LIMIT = 500;
const OFF: Prefs = { on: false, dismissed: false };

const stored = z.object({
  on: z.boolean(),
  dismissed: z.boolean(),
  seen: z.array(z.string()),
  snapshot: z
    .object({
      at: z.number(),
      orders: z.array(
        z.object({
          auctionId: z.number(),
          commitment: z.string(),
          status: z.string(),
          fill: z.string().nullable(),
          amount: z.string(),
          bondForfeited: z.string().nullable(),
          automatic: z.boolean(),
        })
      ),
      auctions: z.record(
        z.string(),
        z.object({
          id: z.number(),
          status: z.enum(["Open", "Cleared", "Failed", "Cancelled"]),
          commitEnd: z.number(),
          revealEnd: z.number(),
          rateTick: z.number().nullable(),
        })
      ),
      loans: z.array(z.object({ seriesId: z.number(), windowEnd: z.number() })),
      claims: z.array(z.object({ seriesId: z.number(), windowEnd: z.number() })),
      sales: z.array(z.object({ seriesId: z.number(), saleId: z.number() })),
    })
    .nullable(),
});
type Stored = z.infer<typeof stored>;

const EMPTY: Stored = { on: false, dismissed: false, seen: [], snapshot: null };

export function createNotifyStore(storage: KeyValue | null, locks: Locks | null) {
  const listeners = new Set<() => void>();
  const prefsCache = new Map<string, Prefs>();

  function read(address: string): Stored {
    const raw = storage?.getItem(PREFIX + address) ?? null;
    if (raw === null) return EMPTY;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch (error) {
      console.warn("the saved notice settings could not be read", error);
      return EMPTY;
    }
    const parsed = stored.safeParse(value);
    return parsed.success ? parsed.data : EMPTY;
  }

  function write(address: string, value: Stored) {
    storage?.setItem(PREFIX + address, JSON.stringify(value));
    prefsCache.delete(address);
  }

  function change(address: string, patch: Partial<Prefs>) {
    write(address, { ...read(address), ...patch });
    for (const listener of listeners) listener();
  }

  function locked<T>(address: string, run: () => Promise<T>): Promise<T> {
    return locks === null ? run() : locks.request(`${PREFIX}${address}`, run);
  }

  return {
    prefs(address: string): Prefs {
      const known = prefsCache.get(address);
      if (known !== undefined) return known;
      const { on, dismissed } = read(address);
      const prefs = on || dismissed ? { on, dismissed } : OFF;
      prefsCache.set(address, prefs);
      return prefs;
    },
    setOn(address: string, on: boolean) {
      change(address, { on });
    },
    dismissCard(address: string) {
      change(address, { dismissed: true });
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    advance(address: string, next: Snapshot): Promise<Notice[]> {
      return locked(address, async () => {
        const current = read(address);
        const seen = new Set(current.seen);
        const fresh = noticesFor(current.snapshot, next).filter((notice) => !seen.has(notice.key));
        const keys = [...current.seen, ...fresh.map((notice) => notice.key)].slice(-SEEN_LIMIT);
        write(address, {
          ...current,
          seen: keys,
          snapshot: {
            ...next,
            auctions: { ...next.auctions },
            orders: [...next.orders],
            loans: [...next.loans],
            claims: [...next.claims],
            sales: [...next.sales],
          },
        });
        return fresh;
      });
    },
  };
}

export type NotifyStore = ReturnType<typeof createNotifyStore>;
