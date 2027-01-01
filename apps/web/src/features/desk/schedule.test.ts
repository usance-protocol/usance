import type { Account, Calendar, Market, Series } from "@usance/api-schema";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { myDates, openingsByTerm, rowsOf } from "./schedule";

const FRIDAY_18 = 1798826400;
const [CETES, TUSDY] = TESTNET.collaterals;

function calendar(
  scheduleId: number,
  collateral: string,
  termDays: number,
  every: number
): Calendar {
  return {
    scheduleId,
    schedule: {
      purchase_token: TESTNET.usdc,
      collateral_token: collateral,
      term_days: termDays,
      first: { commit_start: "1798221600", commit_end: "1798293600", reveal_end: "1798308000" },
      every: String(every),
      open_ahead: "3600",
      slots: 27,
    },
    ended: false,
    opened: [{ slot: 0, auctionId: scheduleId + 1 }],
  };
}

const LIQUIDATION = {
  buf_bps: 12000,
  cut_bps: 9900,
  step: "60",
  tail: "3600",
  cusp_bps: 6000,
  penalty_bps: 500,
  starter_share_bps: 2000,
  dust: "100000000",
  cap: "1000000000000",
};

function market(collateral: string, termDays: number, paused = false): Market {
  return {
    purchase: TESTNET.usdc,
    collateral,
    termDays,
    paused,
    terms: {
      purchase_token: TESTNET.usdc,
      collateral_token: collateral,
      term_days: termDays,
      rate_cap_ticks: 5000,
      min_funding: "1000000000",
      min_order: "100000000",
      bond_bps: 50,
      initial_margin_bps: 10500,
      maintenance_margin_bps: 10250,
      servicing_fee_bps: 30,
      repurchase_window: "86400",
      liquidation: LIQUIDATION,
    },
  };
}

describe("the schedule", () => {
  const calendars = [
    calendar(1, TUSDY.id, 28, 604800),
    calendar(0, CETES.id, 7, 86400),
    calendar(2, CETES.id, 28, 604800),
  ];

  it("lists markets by loan length, then by collateral, with each market's terms", () => {
    const rows = rowsOf(calendars, [market(CETES.id, 7), market(CETES.id, 28)]);
    expect(rows.map((row) => `${row.code} ${row.term}`)).toEqual([
      "CETES 7",
      "CETES 28",
      "tUSDY 28",
    ]);
    expect(rows[2]?.market).toBeUndefined();
  });

  it("groups the next opening by loan length, so the weekly markets are never hidden by the daily ones", () => {
    const rows = rowsOf(calendars, [
      market(CETES.id, 7),
      market(CETES.id, 28),
      market(TUSDY.id, 28),
    ]);
    const groups = openingsByTerm(rows, FRIDAY_18 - 7200);
    expect(groups.map((group) => group.term)).toEqual([7, 28]);
    expect(groups[1]?.at).toBe(FRIDAY_18);
    expect(groups[1]?.openings.map((item) => item.row.code)).toEqual(["CETES", "tUSDY"]);
  });

  it("skips a slot whose opening hour has passed unopened", () => {
    const rows = rowsOf([calendar(0, CETES.id, 7, 86400)], [market(CETES.id, 7)]);
    const [group] = openingsByTerm(rows, FRIDAY_18 + 60);
    expect(group?.at).toBe(FRIDAY_18 + 86400);
  });

  it("dates a loan's repayment and a lender's redemption from the series on chain", () => {
    const series: Series = {
      id: 23,
      claimToken: "CCH7DTZ7PECIRE345WODIQR4HRKY2VVPK3KWBFADU5FFQILIHSMZAXPB",
      lent: "1000000000",
      borrowed: "1000000000",
      debt: "900972223",
      collected: "100000000",
      claims: "1000972222",
      onSale: "0",
      openSales: 0,
      nextSaleId: 0,
      recoveredCash: "0",
      recoveredClaims: "0",
      sales: [],
      params: {
        purchase_token: TESTNET.usdc,
        collateral_token: TESTNET.collaterals[3].id,
        oracle: TESTNET.contracts.oracleGuard,
        purchase_decimals: 7,
        collateral_decimals: 7,
        maturity: "1799085600",
        window_end: "1799172000",
        initial_margin_bps: 10500,
        maintenance_margin_bps: 10250,
        principal: "1000000000",
        liquidation: LIQUIDATION,
      },
    };
    const account = {
      address: "GB2Z4S56QGENTQJFIQM7OVSE466YJY3TW7HY3ARZB2P5NZTRFXL2BDTR",
      orders: [],
      claims: [{ seriesId: 23, claimToken: "C", balance: "5" }],
      obligations: [
        { seriesId: 23, debt: "900972223", collateral: "1", status: "Open" },
        { seriesId: 19, debt: "0", collateral: "0", status: "Repaid" },
      ],
      held: [],
    } satisfies Account;
    expect(myDates(account, [series])).toEqual([
      {
        key: "repay-23",
        what: "Repay loan 23 (tUSDM1)",
        at: 1799172000,
        maturity: 1799085600,
        kind: "repay",
      },
      {
        key: "redeem-23",
        what: "Redeem claims in series 23",
        at: 1799172000,
        maturity: 1799085600,
        kind: "redeem",
      },
    ]);
  });
});
