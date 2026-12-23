import { describe, expect, it } from "vitest";
import { clear } from "./clearing";

const offers = (...orders: [number, number][]) =>
  orders.map(([tick, amount]) => ({ tick, amount }));
const bids = offers;

describe("clear, against the contract's own cases (contracts/libs/clearing)", () => {
  it("fails without a cross or below minimum funding", () => {
    expect(clear(offers([100, 50]), [], 0)).toEqual({ kind: "failed", matched: 0 });
    expect(clear([], bids([100, 50]), 0)).toEqual({ kind: "failed", matched: 0 });
    expect(clear(offers([500, 50]), bids([499, 50]), 0)).toEqual({ kind: "failed", matched: 0 });
    expect(clear(offers([100, 50]), bids([100, 80]), 51)).toEqual({ kind: "failed", matched: 50 });
    expect(clear(offers([100, 50]), bids([100, 80]), 50).kind).toBe("cleared");
  });

  it("clears at one level when both sides meet at one tick", () => {
    expect(clear(offers([400, 100]), bids([400, 100]), 0)).toMatchObject({
      kind: "cleared",
      rateTick: 400,
      matched: 100,
    });
  });

  it("takes the midpoint of the two marginal ticks and cuts the long side at its margin", () => {
    const result = clear(offers([100, 60], [200, 100], [200, 300]), bids([300, 160]), 0);
    expect(result).toMatchObject({ kind: "cleared", matched: 160, rateTick: 250 });
    if (result.kind !== "cleared") return;
    expect(result.offerMarginal).toEqual({ tick: 200, fill: 100, total: 400 });
    expect(result.bidMarginal).toEqual({ tick: 300, fill: 160, total: 160 });
  });

  it("matches the most volume any single rate allows", () => {
    const result = clear(
      offers([450, 1_000_000], [470, 500_000], [520, 800_000]),
      bids([500, 1_000_000], [480, 400_000], [430, 600_000]),
      0
    );
    expect(result).toMatchObject({ kind: "cleared", matched: 1_400_000, rateTick: 475 });
  });
});

describe("fills", async () => {
  const { bidFill, offerFill } = await import("./fills");
  it("fills orders better than the margin in full, shares the margin pro rata and rounds down", () => {
    const result = clear(offers([100, 60], [200, 100], [200, 300]), bids([300, 160]), 0);
    expect(offerFill(result, 100, 60)).toBe(60);
    expect(offerFill(result, 200, 100)).toBe(25);
    expect(offerFill(result, 200, 300)).toBe(75);
    expect(bidFill(result, 300, 160)).toBe(160);
    expect(bidFill(result, 250, 10)).toBe(0);
  });
});
