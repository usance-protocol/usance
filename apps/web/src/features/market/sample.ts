import type { MarketSnapshot } from "./types";

export async function sampleMarket(): Promise<MarketSnapshot> {
  return {
    source: "sample",
    tenors: [
      {
        termDays: 7,
        rateBp: 461,
        changeBp: -3,
        history: [452, 455, 458, 464, 461, 466, 464, 461],
        matched: [180_000, 240_000, 210_000, 330_000, 260_000, 290_000, 350_000, 310_000],
      },
      {
        termDays: 30,
        rateBp: 474,
        changeBp: 2,
        history: [466, 468, 471, 470, 473, 472, 472, 474],
        matched: [410_000, 520_000, 480_000, 560_000, 600_000, 520_000, 590_000, 640_000],
      },
      {
        termDays: 90,
        rateBp: 482,
        changeBp: 5,
        history: [461, 466, 466, 472, 470, 475, 477, 482],
        matched: [720_000, 840_000, 790_000, 910_000, 880_000, 1_020_000, 980_000, 1_250_000],
      },
    ],
    recent: [
      {
        id: 41,
        market: "CETES / USDC",
        termDays: 90,
        rateBp: 482,
        matchedUsdc: 1_250_000,
        txHash: "9f3a71c04b07d9aae2b4c21e1f6e8a0390c1b2d3",
      },
      {
        id: 40,
        market: "CETES / USDC",
        termDays: 30,
        rateBp: 474,
        matchedUsdc: 640_000,
        txHash: "4b07d9aa1f6e8a039f3a71c0e2b4c21e5d6f7a8b",
      },
      {
        id: 39,
        market: "CETES / USDC",
        termDays: 7,
        rateBp: 461,
        matchedUsdc: 310_000,
        txHash: "e2b4c21e9f3a71c01f6e8a034b07d9aac3d4e5f6",
      },
      {
        id: 38,
        market: "CETES / USDC",
        termDays: 90,
        rateBp: 477,
        matchedUsdc: 980_000,
        txHash: "1f6e8a03e2b4c21e9f3a71c04b07d9aa7b8c9d0e",
      },
      {
        id: 37,
        market: "CETES / USDC",
        termDays: 30,
        rateBp: 472,
        matchedUsdc: 520_000,
        txHash: "71c09f3ad9aa4b07c21ee2b48a031f6e2a3b4c5d",
      },
    ],
    totals: { auctionsCleared: 41, matchedUsdc: 18_420_000, borrowersAndLenders: 126 },
    nextAuction: { id: 42, termDays: 90, everyHours: 6 },
  };
}
