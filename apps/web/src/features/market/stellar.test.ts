import { describe, expect, it } from "vitest";
import { stroops } from "./stellar";

describe("stroops", () => {
  it("reads Horizon's seven-decimal amounts exactly", () => {
    expect(stroops("305030271.1219581")).toBe(BigInt("3050302711219581"));
  });

  it("pads short fractions and whole numbers", () => {
    expect(stroops("870.94")).toBe(BigInt("8709400000"));
    expect(stroops("0")).toBe(BigInt(0));
  });
});
