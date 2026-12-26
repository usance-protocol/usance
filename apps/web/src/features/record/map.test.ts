import type { AuctionDetail } from "@usance/api-schema";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { phaseOf, revealedTotals, salePriceAt, stairstepPrice, toDetail } from "./map";

const times = { commitStart: 1_000, commitEnd: 2_000, revealEnd: 3_000 };

describe("the contract's rules, mirrored", () => {
  it("names the phase exactly as the contract's phase_of does, to the second", () => {
    const open = { ...times, status: "Open" as const };
    expect(phaseOf(open, 999)).toBe("Pending");
    expect(phaseOf(open, 1_000)).toBe("Commit");
    expect(phaseOf(open, 1_999)).toBe("Commit");
    expect(phaseOf(open, 2_000)).toBe("Reveal");
    expect(phaseOf(open, 2_999)).toBe("Reveal");
    expect(phaseOf(open, 3_000)).toBe("Clearable");
    for (const status of ["Cleared", "Failed", "Cancelled"] as const) {
      expect(phaseOf({ ...times, status }, 0)).toBe(status);
      expect(phaseOf({ ...times, status }, 9_999)).toBe(status);
    }
  });

  it("prices a sale exactly as the contract's stairstep_price, on the contract's own test values", () => {
    const top = BigInt("129600000000000");
    expect(stairstepPrice(top, 9_900, BigInt(0))).toBe(top);
    expect(stairstepPrice(top, 9_900, BigInt(1))).toBe(BigInt("128304000000000"));
    expect(stairstepPrice(top, 9_900, BigInt(2))).toBe(BigInt("127020960000000"));
    expect(stairstepPrice(top, 9_900, BigInt("18446744073709551615"))).toBe(BigInt(0));
    expect(stairstepPrice(top, 0, BigInt(1))).toBe(BigInt(0));
  });

  it("steps the price once per step and flags a sale that needs a restart, as price_at does", () => {
    const sale = { top: BigInt("129600000000000"), started: 1_000 };
    const rules = { cutBps: 9_900, step: BigInt(60), tail: BigInt(3_600), cuspBps: 6_000 };
    expect(salePriceAt(sale, rules, 1_059)).toEqual({ value: sale.top, needsRestart: false });
    expect(salePriceAt(sale, rules, 1_060).value).toBe(BigInt("128304000000000"));
    expect(salePriceAt(sale, rules, 1_000 + 3_601).needsRestart).toBe(true);
    expect(salePriceAt(sale, { ...rules, cuspBps: 9_950 }, 1_060).needsRestart).toBe(true);
    expect(() => salePriceAt(sale, { ...rules, step: BigInt(0) }, 1_060)).toThrow(/step/);
  });
});

describe("an auction from the history API", () => {
  const usdc = TESTNET.usdc;
  const usdm1 = TESTNET.collaterals[3].id;
  const detail: AuctionDetail = {
    id: 14,
    status: "Cleared",
    termDays: 1,
    purchaseToken: usdc,
    collateralToken: usdm1,
    commitStart: "1798221649",
    commitEnd: "1798222849",
    revealEnd: "1798224049",
    rateTick: 425,
    matched: "10000000",
    createdLedger: 6439579,
    config: {
      purchase_token: usdc,
      collateral_token: usdm1,
      term_days: 1,
      rate_cap_ticks: 5_000,
      min_funding: "10000000",
      min_order: "5000000",
      bond_bps: 50,
      initial_margin_bps: 12_000,
      maintenance_margin_bps: 11_000,
      servicing_fee_bps: 30,
      repurchase_window: "1800",
      liquidation: {
        buf_bps: 12_000,
        cut_bps: 9_900,
        step: "60",
        tail: "3600",
        cusp_bps: 6_000,
        penalty_bps: 500,
        starter_share_bps: 100,
        dust: "0",
        cap: "0",
      },
      commit_start: "1798221649",
      commit_end: "1798222849",
      reveal_end: "1798224049",
      oracle: TESTNET.contracts.oracleGuard,
    },
    orders: [
      order("Offer", "5000000", 420, "Settled"),
      order("Offer", "16000000", 425, "Settled"),
      order("Bid", "10000000", 430, "Settled"),
      order("Bid", "7000000", null, "Committed"),
    ],
    transactions: [{ event: "AuctionCleared", txHash: "ab", ledger: 1, closedAt: "1798224100" }],
  };

  function order(side: "Offer" | "Bid", amount: string, rateTick: number | null, status: string) {
    return {
      auctionId: 14,
      owner: "GAGVBR4OK4ZKKBOILIBZTOCWOTIZLTEPFNGRQ5GKGGOJBCE7ECCRHZWE",
      commitment: `${side}-${amount}`,
      side,
      amount,
      collateral: "0",
      bond: "0",
      status,
      rateTick,
      fill: null,
      obligation: null,
      fee: null,
      bondForfeited: null,
      sealed: null,
    };
  }

  it("counts only revealed orders in each side's revealed total", () => {
    const shaped = toDetail(detail, null);
    expect(shaped.revealed).toEqual({ offers: BigInt(21_000_000), bids: BigInt(10_000_000) });
    expect(revealedTotals([])).toEqual({ offers: BigInt(0), bids: BigInt(0) });
  });

  it("keeps a sealed order's rate hidden and ends the loans term days after reveals close", () => {
    const shaped = toDetail(detail, null);
    expect(shaped.orders.at(-1)?.rateBp).toBeNull();
    expect(shaped.maturity).toBe(1_798_224_049 + 86_400);
    expect(shaped.collateral.code).toBe("tUSDM1");
    expect(shaped.listed).toBe(false);
  });
});
