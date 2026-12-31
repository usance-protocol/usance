import { describe, expect, it } from "vitest";
import {
  purchase,
  borrowPreview,
  claimFace,
  collateralFor,
  collateralValue,
  lendPreview,
  marginRequirement,
  repurchasePrice,
  salePrice,
  servicingFee,
} from "../src/preview.js";

const terms = {
  termDays: 91,
  bondBps: 50,
  initialMarginBps: 12_000,
  maintenanceMarginBps: 11_000,
  servicingFeeBps: 30,
  rateCapTicks: 5_000,
};
const USDC = BigInt(10_000_000);

describe("the Desk's previews follow the contracts' arithmetic", () => {
  it("rounds what a borrower owes up and what a lender is owed down", () => {
    const principal = BigInt(1);
    expect(repurchasePrice(principal * USDC, 450, 91)).toBe(BigInt(10_113_750));
    expect(claimFace(BigInt(3), 450, 91)).toBe(BigInt(3));
    expect(repurchasePrice(BigInt(3), 450, 91)).toBe(BigInt(4));
  });

  it("matches the worked loan on the site: 360,000 USDC for 91 days at 4.50%", () => {
    const amount = BigInt(360_000) * USDC;
    expect(repurchasePrice(amount, 450, 91)).toBe(BigInt(364_095) * USDC);
    expect(servicingFee(amount, 30, 91)).toBe(BigInt(273) * USDC);
  });

  it("asks a lender for the amount plus a bond that never falls short by a unit", () => {
    const preview = lendPreview(BigInt(1_000_001), 400, terms);
    expect(preview.bond).toBe(BigInt(5_001));
    expect(preview.total).toBe(BigInt(1_005_002));
  });

  it("asks a borrower for the smallest collateral the contract accepts at the rate cap", () => {
    const price = { value: BigInt(604_000_000_000), decimals: 14 };
    const amount = BigInt(100) * USDC;
    const preview = borrowPreview(amount, 600, terms, price, { collateral: 7, purchase: 7 });
    expect(preview.required).toBe(marginRequirement(amount, 5_000, 91, 12_000));
    expect(collateralValue(preview.collateral, price, 7, 7)).toBeGreaterThanOrEqual(
      preview.required
    );
    expect(collateralValue(preview.collateral - BigInt(1), price, 7, 7)).toBeLessThan(
      preview.required
    );
    expect(preview.receive).toBe(amount - preview.fee);
  });

  it("finds the price at which a loan's collateral stops covering its maintenance level", () => {
    const debt = BigInt(100) * USDC;
    const collateral = BigInt(2_000) * USDC;
    const at = salePrice(debt, collateral, 11_000, { collateral: 7, purchase: 7 }, 14);
    const price = { value: at, decimals: 14 };
    expect(collateralValue(collateral, price, 7, 7)).toBeGreaterThanOrEqual(BigInt(110) * USDC);
    expect(collateralValue(collateral, { value: at - BigInt(1), decimals: 14 }, 7, 7)).toBeLessThan(
      BigInt(110) * USDC
    );
    expect(collateralFor(BigInt(0), price, 7, 7)).toBe(BigInt(0));
  });
});

describe("purchase, mirroring the locker's take", () => {
  const price = { value: BigInt("118814642108625"), decimals: 14 };
  const decimals = { collateral: 7, purchase: 7 };
  const sale = { target: BigInt(10501168), lot: BigInt(300000000) };
  const dust = BigInt(100000);

  it("never charges more than the sale's target, and sells only what that covers", () => {
    const result = purchase(sale, price, decimals, BigInt(300000000), dust);
    expect(result).toEqual({ ok: true, paid: BigInt(10501168), collateral: BigInt(8838278) });
  });

  it("charges the price for a small buy that leaves more than dust", () => {
    const result = purchase(sale, price, decimals, BigInt(5000000), dust);
    expect(result).toEqual({ ok: true, paid: BigInt(5940733), collateral: BigInt(5000000) });
  });

  it("stops one dust short of the target rather than leave dust behind", () => {
    const result = purchase(sale, price, decimals, BigInt(8800000), dust);
    expect(result.ok && result.paid).toBe(sale.target - dust);
  });

  it("refuses when the whole target is under the dust floor", () => {
    const tiny = { target: BigInt(50000), lot: BigInt(300000000) };
    expect(purchase(tiny, price, decimals, BigInt(10000), dust)).toEqual({
      ok: false,
      reason: "LeavesDust",
    });
  });
});
