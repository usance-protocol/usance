import { describe, expect, it } from "vitest";
import { rateTicks } from "./ticks";

describe("rateTicks", () => {
  it("uses an even step that covers the data with room above and below", () => {
    expect(rateTicks([461, 466, 466, 472, 470, 475, 477, 482])).toEqual([455, 465, 475, 485]);
  });

  it("widens the step when the range is large, keeping it even", () => {
    const ticks = rateTicks([400, 520]);
    const steps = ticks.slice(1).map((value, index) => value - (ticks[index] ?? value));
    expect(new Set(steps).size).toBe(1);
    expect(ticks[0]).toBeLessThanOrEqual(398);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(522);
    expect(ticks.length).toBeLessThanOrEqual(6);
  });
});
