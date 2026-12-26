import { describe, expect, it } from "vitest";
import { breakerState } from "./saleBreaker";

describe("the sale circuit breaker", () => {
  it("names each level, and treats any level above three as fully stopped", () => {
    expect(breakerState(0).label).toBe("All allowed");
    expect(breakerState(1).label).toBe("No new sales");
    expect(breakerState(2).label).toBe("No new sales or restarts");
    expect(breakerState(3).label).toBe("All sales stopped");
    expect(breakerState(9).label).toBe("All sales stopped");
  });
});
