import { describe, expect, it } from "vitest";
import { clear } from "./clearing";

describe("the home page auction example", () => {
  it("clears at 4.78 % with seven orders matched on each side, by the contract's rule", () => {
    const bids = [532, 515, 504, 498, 492, 488, 481, 474, 463, 452, 441, 430];
    const offers = [436, 447, 455, 462, 468, 476, 471, 494, 507, 519, 528, 541];
    const result = clear(
      offers.map((tick) => ({ tick, amount: 1 })),
      bids.map((tick) => ({ tick, amount: 1 })),
      1
    );
    expect(result).toMatchObject({ kind: "cleared", rateTick: 478, matched: 7 });
  });
});
