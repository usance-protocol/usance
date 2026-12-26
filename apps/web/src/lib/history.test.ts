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
