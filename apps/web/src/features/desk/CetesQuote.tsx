"use client";

import { useQuery } from "@tanstack/react-query";
import { fixedPoint, formatInteger } from "@/lib/format";
import { deskKeys, readCetesQuote } from "./data";
import { QUOTE_XLM } from "./exchange";

const CENT = BigInt(100_000);

function upToCent(value: bigint): bigint {
  return ((value + CENT - BigInt(1)) / CENT) * CENT;
}

export function CetesQuote() {
  const quote = useQuery({
    queryKey: deskKeys.cetesQuote(),
    queryFn: readCetesQuote,
    refetchInterval: 60_000,
  });
  if (quote.isPending) {
    return <span className="text-ink-2">Reading the exchange…</span>;
  }
  if (quote.isError) {
    return (
      <span className="text-ink-2">
        The exchange could not be read just now; the guide retries every minute.
      </span>
    );
  }
  const { cetes, usdc, loan, need, termDays } = quote.data;
  const short = usdc === null || usdc < need;
  return (
    <span>
      Right now, {formatInteger(QUOTE_XLM)} test XLM buys{" "}
      <strong className="tabular text-ink">{fixedPoint(cetes, 7, 4)} CETES</strong>
      {usdc === null ? "" : `, worth about ${fixedPoint(usdc, 7, 2)} USDC`}. The smallest {termDays}
      -day loan, {fixedPoint(loan, 7, 2)} USDC, needs about {fixedPoint(upToCent(need), 7, 2)} USDC
      of CETES as collateral,{" "}
      {short ? "so this route cannot fund a borrowing order today." : "and that is enough."}
    </span>
  );
}
