import { auction, locker, rateFeed } from "@usance/sdk";
import { describe, expect, it } from "vitest";

import { errorName } from "../src/adapters/errors.js";

describe("errorName", () => {
  it("names a contract error by its code in the contract's own table", () => {
    const simulated =
      "HostError: Error(Contract, #1)\n\nEvent log (newest first):\n   0: [Diagnostic Event] ...";
    expect(errorName(simulated, auction.Error)).toBe("AuctionNotFound");
    expect(errorName("HostError: Error(Contract, #12)", locker.Error)).toBe("Healthy");
    expect(errorName("HostError: Error(Contract, #9)", locker.Error)).toBe("OracleFailed");
    expect(errorName("HostError: Error(Contract, #13)", rateFeed.Error)).toBe("AlreadyRecorded");
  });

  it("keeps the code of an error the table does not know, and any other failure as it is", () => {
    expect(errorName("HostError: Error(Contract, #999)", auction.Error)).toBe(
      "contract error #999"
    );
    expect(errorName("HostError: Error(Auth, InvalidAction)", auction.Error)).toBe(
      "HostError: Error(Auth, InvalidAction)"
    );
  });
});
