import { describe, expect, it } from "vitest";
import { borrowerFee, collateralRequired } from "./quote";

describe("borrower quote", () => {
  it("charges the yearly fee for the days borrowed, actual/360, never below the exact amount, like the contract", () => {
    expect(borrowerFee(BigInt(1000000), 30, 90)).toBe(BigInt(750));
    expect(borrowerFee(BigInt(1), 30, 7)).toBe(BigInt(1));
  });

  it("requires collateral of the margin on what is repaid, never below the exact amount", () => {
    expect(collateralRequired(BigInt(1012050), 12000)).toBe(BigInt(1214460));
    expect(collateralRequired(BigInt(1), 12000)).toBe(BigInt(2));
  });
});
