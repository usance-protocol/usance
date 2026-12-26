import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { LEDGER, tally } from "./parts";

describe("the what-is-live ledger", () => {
  const addresses = LEDGER.flatMap((group) => group.rows.flatMap((row) => row.address ?? []));

  it("lists every contract the app is configured with", () => {
    const configured = Object.values(TESTNET.contracts);
    expect(configured.filter((id) => !addresses.includes(id))).toEqual([]);
  });

  it("counts each state from the rows themselves", () => {
    const rows = LEDGER.flatMap((group) => group.rows);
    const counts = tally(LEDGER);
    expect(counts.live + counts.built + counts.planned).toBe(rows.length);
  });
});
