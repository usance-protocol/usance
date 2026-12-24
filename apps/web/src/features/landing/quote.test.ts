import { describe, expect, it } from "vitest";
import { borrowerFee, collateralRequired, weightedMedian } from "./quote";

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

describe("weightedMedian", () => {
  it("picks the rate where half the volume sits below", () => {
    expect(weightedMedian([461, 466, 482], [1, 1, 5])).toBe(482);
    expect(weightedMedian([461, 466, 482], [3, 1, 1])).toBe(461);
  });
});
