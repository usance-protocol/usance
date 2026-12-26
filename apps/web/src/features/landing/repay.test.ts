import { describe, expect, it } from "vitest";
import { borrowerDebt, lenderFace } from "./repay";

describe("what a loan costs and pays, as the contract rounds it", () => {
  it("charges simple interest on an actual/360 basis", () => {
    expect(borrowerDebt(BigInt(1000000), 482, 90)).toBe(BigInt(1012050));
    expect(lenderFace(BigInt(1000000), 482, 90)).toBe(BigInt(1012050));
  });

  it("matches the contract's own case of a full year at 5 percent", () => {
    expect(borrowerDebt(BigInt(1000000), 500, 360)).toBe(BigInt(1050000));
  });

  it("rounds the borrower's debt up and the lender's claim down, like repurchase_price and claim_face", () => {
    expect(borrowerDebt(BigInt(1), 482, 7)).toBe(BigInt(2));
    expect(lenderFace(BigInt(1), 482, 7)).toBe(BigInt(1));
    expect(borrowerDebt(BigInt(900000), 482, 91)).toBe(BigInt(910966));
    expect(lenderFace(BigInt(900000), 482, 91)).toBe(BigInt(910965));
  });
});
