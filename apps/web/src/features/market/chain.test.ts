import { describe, expect, it } from "vitest";
import { earliest, nextOpening } from "./chain";

const DAY = 86_400;

describe("when a calendar's next auction opens", () => {
  it("is the first slot before the calendar starts", () => {
    expect(nextOpening(1_000, DAY, 10, 500)).toBe(1_000);
  });

  it("is the next slot between two slots, and the same slot at its exact start", () => {
    expect(nextOpening(1_000, DAY, 10, 1_000 + DAY + 1)).toBe(1_000 + 2 * DAY);
    expect(nextOpening(1_000, DAY, 10, 1_000 + 2 * DAY)).toBe(1_000 + 2 * DAY);
  });

  it("is none once every slot has opened", () => {
    expect(nextOpening(1_000, DAY, 3, 1_000 + 2 * DAY + 1)).toBeNull();
  });
});

describe("the earliest upcoming auction", () => {
  it("is the soonest of all open calendars, or none", () => {
    expect(earliest([])).toBeNull();
    expect(
      earliest([
        { termDays: 28, collateral: "CETES", opensAt: 300 },
        { termDays: 7, collateral: "tUSDY", opensAt: 200 },
      ])
    ).toEqual({ termDays: 7, collateral: "tUSDY", opensAt: 200 });
  });
});
