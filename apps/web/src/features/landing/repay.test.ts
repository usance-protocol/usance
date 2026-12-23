import { describe, expect, it } from "vitest";
import { repayment } from "./repay";

describe("repayment", () => {
  it("charges simple interest on an actual/360 basis", () => {
    expect(repayment(BigInt(1000000), 482, 90)).toBe(BigInt(1012050));
  });

  it("matches the contract's own case of a full year at 5 percent", () => {
    expect(repayment(BigInt(1000000), 500, 360)).toBe(BigInt(1050000));
  });

  it("rounds interest down to the base unit", () => {
    expect(repayment(BigInt(1), 482, 7)).toBe(BigInt(1));
  });
});
