"use client";

import { useQuery } from "@tanstack/react-query";
import { fixedPoint, formatInteger } from "@/lib/format";
import { deskKeys, readCetesQuote } from "./data";
import { QUOTE_XLM } from "./exchange";

const NEEDED = BigInt(105_000_000);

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
  const { cetes, usdc } = quote.data;
  const short = usdc === null || usdc < NEEDED;
  return (
    <span>
      Right now, {formatInteger(QUOTE_XLM)} test XLM buys{" "}
      <strong className="tabular text-ink">{fixedPoint(cetes, 7, 4)} CETES</strong>
      {usdc === null ? "" : `, worth about ${fixedPoint(usdc, 7, 2)} USDC`}.{" "}
      {short
        ? "A 10 USDC loan needs about 10.50 USDC of collateral, so this route cannot fund a borrowing order today."
        : "That is enough collateral for a 10 USDC loan."}
    </span>
  );
}
