import type { auction, locker, rateFeed } from "@usance/sdk";
import { describe, expect, it } from "vitest";

import { contracts, native, returned, state } from "./support/fixture.js";
import { addressOf } from "./support/vault.js";
import { foldedInMemory as folded } from "./support/folded.js";

function entries(prefix: string) {
  return Object.entries(state).filter(([key]) => key.startsWith(`${prefix}.`));
}

describe("folding the contracts' own lifecycle", async () => {
  const { store, watched } = await folded();
  const checked = new Set<string>();
  const check = (key: string) => checked.add(key);

  it("decodes every event from a watched contract and finds both claim tokens", () => {
    expect(watched).toBeGreaterThan(60);
    expect([...store.claimTokens.keys()].sort()).toEqual([...contracts.claimTokens].sort());
  });

  it("rebuilds every auction and its clearing result", () => {
    for (const [key, hex] of entries("auction")) {
      const id = Number(key.split(".")[1]);
      const chain = returned<auction.Auction>("auction", "auction", hex);
      const row = store.auctions.get(id);
      expect(row?.status).toBe(chain.status.tag);
      expect(row?.config).toEqual(chain.config);
      check(key);
    }
    for (const [key, hex] of entries("result")) {
      const row = store.auctions.get(Number(key.split(".")[1]));
      if (hex === "missing") {
        expect(row?.rateTick).toBeNull();
      } else {
        const chain = returned<auction.ClearingResult>("auction", "result", hex);
        expect([row?.rateTick, row?.matched]).toEqual([chain.rate_tick, chain.matched]);
      }
      check(key);
    }
  });

  it("rebuilds every order and what it filled", () => {
    for (const [key, hex] of entries("order")) {
      const [, auctionId, owner, commitment] = key.split(".");
      const row = store.orders.get(`${auctionId}/${addressOf(owner ?? "")}/${commitment}`);
      expect(row).toBeDefined();
      if (hex === "missing") {
        expect(row?.status).toBe("Cancelled");
      } else {
        const chain = returned<auction.Order>("auction", "order", hex);
        expect(row).toMatchObject({
          owner: chain.owner,
          side: chain.side.tag,
          amount: chain.amount,
          collateral: chain.collateral,
          bond: chain.bond,
          status: chain.status.tag,
        });
        expect(row?.rateTick ?? 0).toBe(chain.rate_tick);
      }
      check(key);
    }
    for (const [key, hex] of entries("filled")) {
      const [, auctionId, owner, commitment] = key.split(".");
      const row = store.orders.get(`${auctionId}/${addressOf(owner ?? "")}/${commitment}`);
      expect(row).toBeDefined();
      if (hex === "missing") {
        const cleared = store.auctions.get(Number(auctionId))?.status === "Cleared";
        expect(row?.status === "Cancelled" || !cleared).toBe(true);
      } else {
        const fill = returned<bigint>("auction", "filled", hex);
        expect(row?.status).not.toBe("Revealed");
        expect(row?.fill ?? 0n).toBe(fill);
      }
      check(key);
    }
  });

  it("rebuilds every series, sale and obligation", () => {
    for (const [key, hex] of entries("series")) {
      const chain = returned<locker.Series>("locker", "series", hex);
      expect(store.seriesRows.get(Number(key.split(".")[1]))).toMatchObject({
        claimToken: chain.claim_token,
        params: chain.params,
        lent: chain.lent,
        borrowed: chain.borrowed,
        debt: chain.debt,
        collected: chain.collected,
        claims: chain.claims,
        onSale: chain.on_sale,
        openSales: chain.open_sales,
        nextSaleId: chain.next_sale_id,
        recoveredCash: chain.recovered_cash,
        recoveredClaims: chain.recovered_claims,
      });
      check(key);
    }
    for (const [key, hex] of entries("sale")) {
      const [, seriesId, saleId] = key.split(".");
      const row = store.sales.get(`${seriesId}/${saleId}`);
      if (hex === "missing") {
        expect(row?.open).toBe(false);
      } else {
        const chain = returned<locker.Sale>("locker", "sale", hex);
        expect(row).toMatchObject({
          open: true,
          borrower: chain.borrower,
          starter: chain.starter,
          debt: chain.debt,
          target: chain.target,
          starterShare: chain.starter_share,
          lot: chain.lot,
          top: chain.top,
          started: chain.started,
        });
      }
      check(key);
    }
    for (const [key, hex] of entries("obligation")) {
      const [, seriesId, holder] = key.split(".");
      const row = store.obligations.get(`${seriesId}/${native<string>(holder ?? "")}`);
      if (hex === "missing") {
        expect(row === undefined || row.status !== "Open").toBe(true);
      } else {
        const chain = returned<locker.Obligation>("locker", "obligation", hex);
        expect(row).toMatchObject({
          status: "Open",
          debt: chain.debt,
          collateral: chain.collateral,
        });
      }
      check(key);
    }
  });

  it("rebuilds every claim balance and each series' supply", () => {
    for (const [key, hex] of entries("claims")) {
      const [, seriesId, holder] = key.split(".");
      if (holder === "supply") {
        const supply = [...store.claimBalances.values()]
          .filter((row) => row.seriesId === Number(seriesId))
          .reduce((sum, row) => sum + row.balance, 0n);
        expect(supply).toBe(native<bigint>(hex));
      } else {
        const row = store.claimBalances.get(`${seriesId}/${native<string>(holder ?? "")}`);
        expect(row?.balance ?? 0n).toBe(native<bigint>(hex));
      }
      check(key);
    }
  });

  it("rebuilds held payments, reserves and the rate history", () => {
    for (const market of ["auction", "locker"] as const) {
      for (const [key, hex] of entries(`${market}_held`)) {
        const owner = native<string>(key.split(".")[1] ?? "");
        const row = store.helds.get(`${market}/${contracts.usdc}/${owner}`);
        expect(row?.amount ?? 0n).toBe(native<bigint>(hex));
        check(key);
      }
      const reserve = state[`${market}_reserve`] ?? "";
      expect(store.reserves.get(`${market}/${contracts.usdc}`)?.amount ?? 0n).toBe(
        native<bigint>(reserve)
      );
      check(`${market}_reserve`);
    }
    const last = returned<rateFeed.Entry>(
      "rateFeed",
      "last_auction",
      state["feed.last_auction.28"] ?? ""
    );
    expect(store.rates.filter((row) => row.termDays === 28).at(-1)).toMatchObject({
      auctionId: last.auction_id,
      rateTick: last.rate_tick,
      matched: last.matched,
      revealEnd: last.reveal_end,
    });
    check("feed.last_auction.28");
  });

  it("covers a sale left open after a restart and a series redeemed at a loss", () => {
    const open = [...store.sales.values()].filter((row) => row.open);
    expect(open.length).toBeGreaterThan(0);
    expect([...store.seriesRows.values()].some((row) => row.recoveredClaims > 0n)).toBe(true);
    expect([...store.sales.values()].some((row) => !row.open && (row.shortfall ?? 0n) > 0n)).toBe(
      true
    );
  });

  it("rebuilds every market, calendar and opened slot", () => {
    for (const [key, hex] of entries("market")) {
      const chain = returned<auction.Market>("auction", "market", hex);
      const row = store.marketTermsRows.get(
        `${chain.terms.purchase_token}/${chain.terms.collateral_token}/${chain.terms.term_days}`
      );
      expect(row?.terms).toEqual(chain.terms);
      expect(row?.paused).toBe(chain.paused);
      check(key);
    }
    for (const [key, hex] of entries("schedule")) {
      const chain = returned<auction.Calendar>("auction", "schedule", hex);
      const row = store.calendars.get(Number(key.split(".")[1]));
      expect(row?.schedule).toEqual(chain.schedule);
      expect(row?.ended).toBe(chain.ended);
      check(key);
    }
    for (const [key, hex] of entries("opened")) {
      const [, scheduleId, slot] = key.split(".");
      const row = store.slots.get(`${scheduleId}/${slot}`);
      if (hex === "missing") {
        expect(row).toBeUndefined();
      } else {
        expect(row?.auctionId).toBe(returned<number>("auction", "opened", hex));
      }
      check(key);
    }
  });

  it("compared every value the contracts reported", () => {
    expect([...checked].sort()).toEqual(Object.keys(state).sort());
  });

  it("reaches the same tables when the whole history is folded twice", async () => {
    const again = await folded();
    expect(again.store).toEqual(store);
  });
});
