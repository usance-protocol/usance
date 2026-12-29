import { describe, expect, it } from "vitest";
import { orderNote } from "./orderNote";

const commitEnd = Date.UTC(2026, 11, 30, 14, 0) / 1000;

describe("orderNote", () => {
  it("shows the rate once it is revealed", () => {
    expect(orderNote({ rateTick: 400, sealed: null }, commitEnd, commitEnd + 60)).toBe("at 4.00%");
  });

  it("says the keeper reveals an order sealed to the time lock, in any browser", () => {
    expect(orderNote({ rateTick: null, sealed: "2d2d" }, commitEnd, commitEnd - 60)).toBe(
      "Reveals automatically"
    );
  });

  it("tells the owner when they can reveal an order they reveal themselves", () => {
    expect(orderNote({ rateTick: null, sealed: null }, commitEnd, commitEnd - 60)).toBe(
      "You reveal it from 30 Dec 2026, 14:00 UTC"
    );
    expect(orderNote({ rateTick: null, sealed: null }, commitEnd, commitEnd + 60)).toBe(
      "You reveal it now"
    );
  });
});
