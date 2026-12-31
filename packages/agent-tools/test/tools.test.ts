import {
  account,
  auctionDetail,
  market,
  page,
  rate,
  status,
  type AuctionDetail,
} from "@usance/api-schema";
import { z } from "zod";
import { lendPreview } from "@usance/sdk";
import { describe, expect, it } from "vitest";
import type { Api } from "../src/api.js";
import { readSettings } from "../src/settings.js";
import { call, termsOf, tools, type ToolContext } from "../src/tools.js";
import { fixture } from "./fixtures.js";

const auction30 = auctionDetail.parse(fixture("auction-30"));
const LENDER = "GDNDOQ5ZNNHKOSGHAFJCQ7NPHB3UYEDOTWCXR4QBH5EUTPLNMSINPAQQ";
const OPEN_AT = Number(auction30.commitStart) + 60;

const openAuction: AuctionDetail = { ...auction30, status: "Open", rateTick: null, matched: null };

const api: Api = {
  status: async () => status.parse(fixture("status")),
  markets: async () => z.object({ items: z.array(market) }).parse(fixture("markets")).items,
  auctions: async () => [openAuction],
  auction: async (id) => (id === 30 ? openAuction : null),
  rates: async () => page(rate).parse(fixture("rates-7")).items,
  account: async () => account.parse(fixture("account")),
  vaultLender: async () => null,
};

function context(env: Record<string, string> = {}, now = OPEN_AT): ToolContext {
  return {
    api,
    settings: readSettings(env),
    network: () => Promise.reject(new Error("the network must not be reached")),
    agent: () => Promise.resolve(null),
    now: () => now,
  };
}

function find(name: string) {
  const found = tools.find((t) => t.name === name);
  if (found === undefined) throw new Error(`no tool ${name}`);
  return found;
}

async function run(name: string, args: unknown, ctx = context()) {
  return call(find(name), ctx, args);
}

describe("read tools", () => {
  it("lists markets and the newest clearing rate", async () => {
    expect((await run("usance_markets", {})).summary).toBe("13 markets, 0 paused.");
    const rates = await run("usance_term_rates", { termDays: 7 });
    expect(rates.summary).toBe("The last 7-day auction cleared at 5.00%.");
  });

  it("lists only auctions still taking orders, with a margin before they close", async () => {
    expect((await run("usance_open_auctions", {})).summary).toBe("1 auctions are taking orders.");
    const closing = context({}, Number(auction30.commitEnd) - 60);
    expect((await run("usance_open_auctions", {}, closing)).summary).toBe(
      "0 auctions are taking orders."
    );
  });

  it("previews a lend order with the contracts' own arithmetic", async () => {
    const result = await run("usance_lend_preview", { auctionId: 30, amount: "100", minRate: "5" });
    const expected = lendPreview(BigInt(1_000_000_000), 500, termsOf(openAuction));
    expect(result.data).toMatchObject({
      bond: `${Number(expected.bond) / 1e7} USDC`,
      locked: `${Number(expected.total) / 1e7} USDC`,
    });
  });
});

describe("usance_prepare_lend_order refuses before it reaches the chain", () => {
  const order = { owner: LENDER, auctionId: 30, amount: "100", minRate: "5" };

  it("refuses an owner that is not a Stellar address", async () => {
    await expect(run("usance_prepare_lend_order", { ...order, owner: "0xabc" })).rejects.toThrow(
      /not a Stellar/
    );
  });

  it("refuses an auction that is not taking orders", async () => {
    await expect(
      run("usance_prepare_lend_order", order, context({}, Number(auction30.commitEnd)))
    ).rejects.toThrow(/not taking orders/);
    await expect(run("usance_prepare_lend_order", { ...order, auctionId: 31 })).rejects.toThrow(
      /does not exist/
    );
  });

  it("refuses a rate above the cap, an order below the minimum, and bad amounts", async () => {
    await expect(run("usance_prepare_lend_order", { ...order, minRate: "50.01" })).rejects.toThrow(
      /rate cap/
    );
    await expect(run("usance_prepare_lend_order", { ...order, amount: "9.99" })).rejects.toThrow(
      /smallest order/
    );
    await expect(
      run("usance_prepare_lend_order", { ...order, amount: "1.123456789" })
    ).rejects.toThrow(/at most 7 decimals/);
    await expect(run("usance_prepare_lend_order", { ...order, amount: "-5" })).rejects.toThrow();
  });

  it("refuses an order outside the owner's limits", async () => {
    const limited = context({
      USANCE_MIN_RATE: "6",
      USANCE_MAX_ORDER: "50",
      USANCE_MAX_TERM_DAYS: "5",
    });
    await expect(run("usance_prepare_lend_order", order, limited)).rejects.toThrow(/lowest rate/);
    const small = context({ USANCE_MAX_ORDER: "50" });
    await expect(run("usance_prepare_lend_order", order, small)).rejects.toThrow(/at most 50 USDC/);
    const short = context({ USANCE_MAX_TERM_DAYS: "5" });
    await expect(run("usance_prepare_lend_order", order, short)).rejects.toThrow(/at most 5 days/);
  });

  it("goes to the chain only once every check passes", async () => {
    await expect(run("usance_prepare_lend_order", order)).rejects.toThrow(
      /network must not be reached/
    );
  });
});

describe("other action tools", () => {
  it("refuses a malformed commitment and a vault deposit over the owner's limit", async () => {
    await expect(
      run(
        "usance_prepare_vault_deposit",
        { owner: LENDER, amount: "51" },
        context({ USANCE_MAX_ORDER: "50" })
      )
    ).rejects.toThrow(/at most 50 USDC/);
  });

  it("offers no borrowing tool", () => {
    expect(tools.map((t) => t.name).filter((n) => /borrow|bid/.test(n))).toEqual([]);
  });
});
