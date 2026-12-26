"use client";

import { useState } from "react";
import { latestRate, MARKET_TERMS, type ListedMarket, type TenorRate } from "@/features/market";
import { EXAMPLE_RATE_BP } from "./example";
import { borrowerFee, collateralRequired } from "./quote";
import { borrowerDebt, lenderFace } from "./repay";

export type Side = "borrow" | "lend";

const MAX = BigInt(1_000_000_000_000);

export function useLoanQuote(tenors: TenorRate[], markets: ListedMarket[]) {
  const [side, setSide] = useState<Side>("borrow");
  const [amountText, setAmountText] = useState("1000000");
  const [index, setIndex] = useState(Math.max(0, tenors.length - 1));
  const codes = [...new Set(markets.map((item) => item.code))];
  const [code, setCode] = useState(codes[0] ?? null);
  const tenor = tenors[index] ?? tenors[0];
  const digits = amountText.replace(/[^0-9]/g, "");
  const parsed = digits === "" ? BigInt(0) : BigInt(digits);
  const amount = parsed > MAX ? MAX : parsed;
  const days = tenor?.termDays ?? 0;
  const known = tenor === undefined ? null : latestRate(tenor);
  const rateBp = known ?? EXAMPLE_RATE_BP;
  const repay =
    side === "borrow" ? borrowerDebt(amount, rateBp, days) : lenderFace(amount, rateBp, days);
  const listed = markets.find((item) => item.code === code && item.termDays === days);
  const feeBps = listed?.servicingFeeBps ?? MARKET_TERMS.servicingFeeBps;
  const marginBps = listed?.initialMarginBps ?? MARKET_TERMS.initialMarginBps;
  const fee = borrowerFee(amount, feeBps, days);
  return {
    side,
    setSide,
    amount,
    amountText: amount === BigInt(0) ? "" : amount.toLocaleString("en-US"),
    setAmount: setAmountText,
    tenorIndex: index,
    setTenorIndex: setIndex,
    days,
    rateBp,
    isExample: known === null,
    termsKnown: listed !== undefined,
    codes,
    code,
    setCode,
    feeBps,
    repay,
    interest: repay - amount,
    fee,
    received: amount > fee ? amount - fee : BigInt(0),
    collateral: collateralRequired(repay, marginBps),
  };
}
