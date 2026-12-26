import { describe, expect, it } from "vitest";
import type { ListedMarket } from "./types";
import { termsByCollateral } from "./terms";

const market = (code: string, termDays: number, paused = false): ListedMarket => ({
  collateral: `C${code}`,
  code,
  name: code,
  standIn: code.startsWith("t"),
  termDays,
  initialMarginBps: 12_000,
  maintenanceMarginBps: 11_000,
  servicingFeeBps: 30,
  bondBps: 50,
  paused,
});

describe("one row of terms per collateral", () => {
  it("joins a collateral's loan lengths in order", () => {
    const rows = termsByCollateral([market("CETES", 91), market("CETES", 7), market("CETES", 28)]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.termDays).toEqual([7, 28, 91]);
  });

  it("reads the margins as the share that can be borrowed and the sale line", () => {
    const [row] = termsByCollateral([market("tUSDY", 7)]);
    expect(row?.borrowUpTo).toBe("83.33 %");
    expect(row?.soldBelow).toBe("110 %");
    expect(row?.fee).toBe("0.30 %");
  });

  it("calls a collateral paused only when every one of its markets is", () => {
    const some = termsByCollateral([market("tBENJI", 7, true), market("tBENJI", 28)]);
    const all = termsByCollateral([market("tBENJI", 7, true), market("tBENJI", 28, true)]);
    expect(some[0]?.paused).toBe(false);
    expect(all[0]?.paused).toBe(true);
  });
});
