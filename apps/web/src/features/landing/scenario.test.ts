import { describe, expect, it } from "vitest";
import { FILLS, outcome, PARTIES } from "./scenario";

const party = (key: string) => {
  const found = PARTIES.find((p) => p.key === key);
  if (!found) throw new Error(`no party ${key}`);
  return found;
};

describe("the loan flow scenario", () => {
  it("matches every revealed borrower and fills lenders cheapest first, the last one in part", () => {
    expect(FILLS.get("b3")).toBeUndefined();
    expect(FILLS.get("l4")).toBe(BigInt(2000000));
    expect(FILLS.get("l5")).toBe(BigInt(220000));
    expect(outcome(party("l5")).back).toBe(BigInt(530000));
  });

  it("prices repayments and the fee the way the contract does", () => {
    expect(outcome(party("b1")).owed).toBe(BigInt(910966));
    expect(outcome(party("b1")).received).toBe(BigInt(899317));
    expect(outcome(party("l1")).owed).toBe(BigInt(253045));
  });
});
