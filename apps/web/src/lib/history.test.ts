import { afterEach, describe, expect, it, vi } from "vitest";
import { TESTNET } from "@/config/testnet";
import { historyApi } from "./history";

const CALENDAR = {
  scheduleId: 0,
  schedule: {
    purchase_token: TESTNET.usdc,
    collateral_token: TESTNET.collaterals[0].id,
    term_days: 7,
    first: { commit_start: "1798221600", commit_end: "1798293600", reveal_end: "1798308000" },
    every: "86400",
    open_ahead: "3600",
    slots: 183,
  },
  ended: false,
  opened: [{ slot: 0, auctionId: 1 }],
};

afterEach(() => vi.unstubAllGlobals());

describe("historyApi.calendars", () => {
  it("reads the unpaginated list the API serves at /v1/calendars", async () => {
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith("/v1/calendars")
        ? new Response(JSON.stringify({ items: [CALENDAR] }))
        : new Response("not found", { status: 404 })
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(historyApi.calendars()).resolves.toEqual([CALENDAR]);
    expect(String(fetcher.mock.calls[0]?.[0])).toMatch(/\/v1\/calendars$/);
  });
});

const MARKET = {
  purchase: TESTNET.usdc,
  collateral: TESTNET.collaterals[1].id,
  termDays: 7,
  terms: {
    purchase_token: TESTNET.usdc,
    collateral_token: TESTNET.collaterals[1].id,
    term_days: 7,
    rate_cap_ticks: 5000,
    min_funding: "1000000000",
    min_order: "100000000",
    bond_bps: 50,
    initial_margin_bps: 10500,
    maintenance_margin_bps: 10250,
    servicing_fee_bps: 30,
    repurchase_window: "86400",
    liquidation: {
      buf_bps: 12000,
      cut_bps: 9900,
      step: "60",
      tail: "3600",
      cusp_bps: 6000,
      penalty_bps: 500,
      starter_share_bps: 2000,
      dust: "100000000",
      cap: "1000000000000",
    },
  },
  paused: false,
};

describe("historyApi.markets", () => {
  it("reads every market with its terms and paused flag from /v1/markets", async () => {
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith("/v1/markets")
        ? new Response(JSON.stringify({ items: [MARKET] }))
        : new Response("not found", { status: 404 })
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(historyApi.markets()).resolves.toEqual([MARKET]);
  });
});
