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
