import { describe, expect, it } from "vitest";
import {
  auctionId,
  bpsText,
  listedTerm,
  nextDeadline,
  ratesCsv,
  ratesJson,
  splitAuctions,
  timeline,
} from "./describe";
import type { AuctionRow, Phase, RateRecord } from "./types";

const USDC = { id: "CUSDC", code: "USDC", decimals: 7 };
const CETES = { id: "CCETES", code: "CETES", decimals: 7 };

function row(id: number, phase: Phase, commitEnd = 2_000): AuctionRow & { phase: Phase } {
  return {
    id,
    termDays: 28,
    listed: true,
    collateral: CETES,
    purchase: USDC,
    status: phase === "Cleared" || phase === "Failed" || phase === "Cancelled" ? phase : "Open",
    phase,
    commitStart: 1_000,
    commitEnd,
    revealEnd: 3_000,
    rateBp: phase === "Cleared" ? 425 : null,
    matched: phase === "Cleared" ? BigInt(10_000_000) : null,
  };
}

describe("the public auction record", () => {
  it("puts running auctions first by the soonest deadline and past ones newest first", () => {
    const { live, past } = splitAuctions([
      row(0, "Failed"),
      row(1, "Commit", 5_000),
      row(2, "Cleared"),
      row(3, "Reveal", 2_500),
      row(4, "Pending", 9_000),
      row(5, "Cancelled"),
      row(6, "Clearable", 2_400),
    ]);
    expect(live.map((item) => item.id)).toEqual([6, 3, 1, 4]);
    expect(past.map((item) => item.id)).toEqual([5, 2, 0]);
  });

  it("counts down to the deadline of the phase the contract reports, and to nothing after", () => {
    expect(nextDeadline(row(1, "Pending"))).toEqual({ label: "Orders open in", at: 1_000 });
    expect(nextDeadline(row(1, "Commit"))).toEqual({ label: "Orders close in", at: 2_000 });
    expect(nextDeadline(row(1, "Reveal"))).toEqual({ label: "Reveals close in", at: 3_000 });
    for (const phase of ["Clearable", "Cleared", "Failed", "Cancelled"] as const) {
      expect(nextDeadline(row(1, phase))).toBeNull();
    }
  });

  it("never shows a step as done before the contract has reached it", () => {
    const states = (phase: Phase) => timeline(row(1, phase), 9_000).map((step) => step.state);
    expect(states("Pending")).toEqual(["now", "next", "next", "next"]);
    expect(states("Commit")).toEqual(["done", "now", "next", "next"]);
    expect(states("Reveal")).toEqual(["done", "done", "now", "next"]);
    expect(states("Clearable")).toEqual(["done", "done", "done", "next"]);
    expect(states("Cleared")).toEqual(["done", "done", "done", "now"]);
    expect(states("Failed")).toEqual(["done", "done", "done", "skipped"]);
    expect(states("Cancelled")).toEqual(["done", "skipped", "skipped", "skipped"]);
  });

  it("accepts only a plain auction number that fits the contract's u32", () => {
    expect(auctionId("0")).toBe(0);
    expect(auctionId("15")).toBe(15);
    expect(auctionId("4294967295")).toBe(4_294_967_295);
    for (const hostile of [
      "4294967296",
      "01",
      "-1",
      "1.5",
      "1e3",
      " 1",
      "0x10",
      "",
      "1;DROP",
      "９",
    ]) {
      expect(auctionId(hostile)).toBeNull();
    }
  });

  it("serves only the listed loan lengths", () => {
    expect(listedTerm("28", [7, 28, 91])).toBe(28);
    for (const raw of ["1", "028", "28.0", "abc", "9999"]) {
      expect(listedTerm(raw, [7, 28, 91])).toBeNull();
    }
  });

  it("writes margins and fees without losing a basis point", () => {
    expect(bpsText(12_000)).toBe("120%");
    expect(bpsText(10_250)).toBe("102.50%");
    expect(bpsText(30)).toBe("0.30%");
  });
});

describe("the rate downloads", () => {
  const records: RateRecord[] = [
    {
      auctionId: 9,
      collateral: "CETES",
      rateBp: 451,
      matched: BigInt("123456789012"),
      revealEnd: 1_798_308_000,
    },
    {
      auctionId: 4,
      collateral: "tUSDY",
      rateBp: 400,
      matched: BigInt(10_000_000),
      revealEnd: 1_798_000_000,
    },
  ];

  it("carries exactly the page's records into the CSV, amounts as exact integers", () => {
    const lines = ratesCsv(28, records).trim().split("\n");
    expect(lines).toEqual([
      "auction_id,term_days,collateral,rate_percent,matched_usdc_units,reveal_end_utc",
      "9,28,CETES,4.51,123456789012,2026-12-26T18:00:00.000Z",
      "4,28,tUSDY,4.00,10000000,2026-12-23T04:26:40.000Z",
    ]);
  });

  it("gives the JSON the same records and says what the units are", () => {
    const json = ratesJson(28, records);
    expect(
      json.records.map((record) => [record.auctionId, record.ratePercent, record.matched])
    ).toEqual([
      [9, "4.51", "123456789012"],
      [4, "4.00", "10000000"],
    ]);
    expect(JSON.parse(JSON.stringify(json))).toEqual(json);
  });
});
