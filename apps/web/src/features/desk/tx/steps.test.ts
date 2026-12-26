import { auction, locker } from "@usance/sdk";
import { describe, expect, it } from "vitest";
import { explain } from "./errors";
import { pending, type LogEntry } from "./log";
import { IDLE, isBusy, reduce, stepState, STEPS, type TxEvent, type TxState } from "./steps";

function play(events: TxEvent[]): TxState {
  return events.reduce(reduce, IDLE);
}

describe("the transaction pipeline", () => {
  it("walks the seven steps in order and ends done on the record step", () => {
    const events: TxEvent[] = [
      { type: "start" },
      ...STEPS.map((step) => ({ type: "advance" as const, step })),
      { type: "done" },
    ];
    const end = play(events);
    expect(end.status).toBe("done");
    expect(STEPS.every((step) => stepState(end, step) === "done")).toBe(true);
  });

  it("waits at review without counting as busy, so the user can edit or confirm", () => {
    const state = play([{ type: "start" }, { type: "advance", step: "review" }, { type: "await" }]);
    expect(state.status).toBe("waiting");
    expect(isBusy(state)).toBe(false);
    expect(stepState(state, "check")).toBe("done");
    expect(stepState(state, "review")).toBe("active");
    expect(stepState(state, "sign")).toBe("todo");
  });

  it("never moves backwards or past a failure, and keeps the failing step visible", () => {
    const failed = play([
      { type: "start" },
      { type: "advance", step: "sign" },
      { type: "fail", error: "You declined in your wallet. Nothing was sent." },
      { type: "advance", step: "send" },
      { type: "done" },
    ]);
    expect(failed.status).toBe("failed");
    expect(failed.step).toBe("sign");
    expect(stepState(failed, "sign")).toBe("failed");
    expect(
      play([
        { type: "start" },
        { type: "advance", step: "send" },
        { type: "advance", step: "check" },
      ]).step
    ).toBe("send");
  });

  it("remembers the hash and ledger it was given", () => {
    const state = play([
      { type: "start" },
      { type: "sent", hash: "ab" },
      { type: "confirmed", ledger: 9 },
    ]);
    expect([state.hash, state.ledger]).toEqual(["ab", 9]);
  });

  it("resumes only transactions that were sent and not yet settled", () => {
    const base: LogEntry = {
      id: "1",
      label: "x",
      at: 1,
      step: "confirm",
      status: "working",
      hash: "h",
      ledger: null,
      error: null,
    };
    const entries: LogEntry[] = [
      base,
      { ...base, id: "2", hash: null, step: "sign" },
      { ...base, id: "3", status: "done", step: "record" },
      { ...base, id: "4", status: "failed" },
      { ...base, id: "5", step: "record", status: "working", ledger: 7 },
    ];
    expect(pending(entries).map((entry) => entry.id)).toEqual(["1", "5"]);
  });
});

describe("what a failure says", () => {
  it("names each contract refusal from that contract's own table, never a raw code", () => {
    const code = (table: Record<number, { message: string }>, name: string) =>
      Number(Object.entries(table).find(([, value]) => value.message === name)?.[0]);
    const insufficient = code(auction.Error, "InsufficientCollateral");
    expect(
      explain(new Error(`HostError: Error(Contract, #${insufficient})`), auction.Error)
    ).toMatch(/collateral is worth less/);
    const repay = code(locker.Error, "RepayAboveDebt");
    expect(explain(new Error(`Error(Contract, #${repay})`), locker.Error)).toMatch(
      /more than the loan owes/
    );
    expect(explain(new Error("Error(Contract, #999)"), auction.Error)).toBe(
      "The contract refused this transaction (error #999)."
    );
  });

  it("explains a refused signature, a wrong network, an expiry and a shortfall in plain words", () => {
    expect(explain({ code: -4, message: "User declined access" }, null)).toBe(
      "You declined in your wallet. Nothing was sent."
    );
    expect(explain(new Error("network passphrase mismatch"), null)).toMatch(/another network/);
    expect(explain(new Error("txTooLate"), null)).toMatch(/expired/);
    expect(explain(new Error("txInsufficientBalance"), null)).toMatch(/does not hold enough/);
  });
});

describe("waitForStep", () => {
  it("waits past a sale price step that would land while the wallet signs", async () => {
    const { waitForStep } = await import("./useTransaction");
    const sale = { started: 1_000, step: 60 };
    expect(waitForStep(sale, 1_000 + 10)).toBe(0);
    expect(waitForStep(sale, 1_000 + 50)).toBe(12_000);
    expect(waitForStep(sale, 1_000 + 119)).toBe(3_000);
  });
});

describe("what leaves the panel", () => {
  it("keeps a review on the panel, out of the log and out of the toasts", async () => {
    const { logged, toasted } = await import("./steps");
    const review = { ...IDLE, step: "review" as const, status: "waiting" as const };
    expect(logged(review)).toBe(false);
    expect(toasted(review)).toBe(false);
    const refused = { ...IDLE, step: "check" as const, status: "failed" as const, error: "x" };
    expect(logged(refused)).toBe(false);
    expect(toasted(refused)).toBe(false);
  });

  it("logs from signing on, and toasts once the transaction is sent", async () => {
    const { logged, toasted } = await import("./steps");
    const signing = { ...IDLE, step: "sign" as const, status: "working" as const };
    expect(logged(signing)).toBe(true);
    expect(toasted(signing)).toBe(false);
    const sent = { ...IDLE, step: "confirm" as const, status: "working" as const, hash: "ab" };
    expect(toasted(sent)).toBe(true);
    const done = { ...IDLE, step: "record" as const, status: "done" as const, hash: "ab" };
    expect(toasted(done)).toBe(true);
  });
});

describe("the saved activity", () => {
  it("drops entries saved before this version that never reached the wallet", async () => {
    const saved = new Map<string, string>();
    const fake = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    };
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { value: fake, configurable: true });
    try {
      const address = "GSTALEREVIEWTEST";
      const base = { at: 1, hash: null, ledger: null, error: null };
      saved.set(
        `usance-desk-activity:${address}`,
        JSON.stringify([
          { ...base, id: "a", label: "stale", step: "review", status: "waiting" },
          { ...base, id: "b", label: "kept", step: "confirm", status: "working" },
        ])
      );
      const { readLog } = await import("./log");
      expect(readLog(address).map((entry) => entry.label)).toEqual(["kept"]);
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
      else Reflect.deleteProperty(globalThis, "localStorage");
    }
  });
});
