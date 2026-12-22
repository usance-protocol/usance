import { describe, expect, it } from "vitest";

import { feeOverflow } from "../src/adapters/rpc.js";

describe("feeOverflow", () => {
  it("turns a fee too large for one transaction into a refusal with its reason", () => {
    const built = new Error(
      "Total fee (baseFee * operations + resourceFee) exceeds the maximum uint32 value (4294967295). Got 19216514174."
    );
    expect(feeOverflow(built)).toEqual({
      kind: "refused",
      reason: "the fee is more than one transaction can carry (19216514174 stroops)",
    });
  });

  it("leaves every other failure to the caller", () => {
    expect(feeOverflow(new Error("fetch failed"))).toBeNull();
    expect(feeOverflow("not an error")).toBeNull();
  });
});
