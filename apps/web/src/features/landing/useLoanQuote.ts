"use client";

import { useState } from "react";
import { MARKET_TERMS, type TenorRate } from "@/features/market";
import { borrowerFee, collateralRequired } from "./quote";
import { repayment } from "./repay";

export type Side = "borrow" | "lend";

const MAX = BigInt(1_000_000_000_000);

export function useLoanQuote(tenors: TenorRate[]) {
  const [side, setSide] = useState<Side>("borrow");
  const [amountText, setAmountText] = useState("1000000");
  const [index, setIndex] = useState(Math.max(0, tenors.length - 1));
  const tenor = tenors[index] ?? tenors[0];
  const digits = amountText.replace(/[^0-9]/g, "");
  const parsed = digits === "" ? BigInt(0) : BigInt(digits);
  const amount = parsed > MAX ? MAX : parsed;
  const days = tenor?.termDays ?? 0;
  const rateBp = tenor?.rateBp ?? 0;
  const repay = repayment(amount, rateBp, days);
  const fee = borrowerFee(amount, MARKET_TERMS.servicingFeeBps, days);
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
    repay,
    interest: repay - amount,
    fee,
    received: amount > fee ? amount - fee : BigInt(0),
    collateral: collateralRequired(repay, MARKET_TERMS.initialMarginBps),
  };
}
