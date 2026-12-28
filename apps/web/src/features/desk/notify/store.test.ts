import { describe, expect, it } from "vitest";
import type { Snapshot } from "./events";
import { createNotifyStore, type KeyValue, type Locks } from "./store";

function memory(): KeyValue {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function queueLocks(): Locks {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request: <T>(_name: string, run: () => Promise<T>) => {
      const next = tail.then(run);
      tail = next.catch(() => undefined);
      return next;
    },
  };
}

const ME = "GAAA";
const snap = (at: number, sales: Snapshot["sales"] = []): Snapshot => ({
  at,
  orders: [],
  auctions: {},
  loans: [],
  claims: [],
  sales,
});

describe("the notice store", () => {
  it("starts off, remembers the switch per account, and tells listeners", () => {
    const store = createNotifyStore(memory(), null);
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    expect(store.prefs(ME).on).toBe(false);
    store.setOn(ME, true);
    expect(store.prefs(ME).on).toBe(true);
    expect(store.prefs("GBBB").on).toBe(false);
    store.dismissCard(ME);
    expect(store.prefs(ME).dismissed).toBe(true);
    expect(calls).toBe(2);
  });

  it("gives each notice once, and nothing for the first reading", async () => {
    const store = createNotifyStore(memory(), null);
    expect(await store.advance(ME, snap(100))).toEqual([]);
    const sale = [{ seriesId: 14, saleId: 0 }];
    expect((await store.advance(ME, snap(160, sale))).map((n) => n.key)).toEqual(["sale:14:0"]);
    expect(await store.advance(ME, snap(220, sale))).toEqual([]);
  });

  it("never gives the same notice to two tabs reading at once", async () => {
    const storage = memory();
    const locks = queueLocks();
    const first = createNotifyStore(storage, locks);
    const second = createNotifyStore(storage, locks);
    await first.advance(ME, snap(100));
    const sale = [{ seriesId: 14, saleId: 0 }];
    const [a, b] = await Promise.all([
      first.advance(ME, snap(160, sale)),
      second.advance(ME, snap(161, sale)),
    ]);
    expect([...a, ...b].map((n) => n.key)).toEqual(["sale:14:0"]);
  });

  it("does not repeat a notice even if its event shows up again later", async () => {
    const store = createNotifyStore(memory(), null);
    await store.advance(ME, snap(100));
    await store.advance(ME, snap(160, [{ seriesId: 14, saleId: 0 }]));
    await store.advance(ME, snap(220));
    expect(await store.advance(ME, snap(280, [{ seriesId: 14, saleId: 0 }]))).toEqual([]);
  });
});
