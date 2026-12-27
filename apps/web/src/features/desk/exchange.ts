import { z } from "zod";
import { BROWSER_HORIZON_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { parseUnits } from "./amount";
import { marginRequirement } from "./preview";

export const QUOTE_XLM = 1000;

const paths = z.object({
  _embedded: z.object({ records: z.array(z.object({ destination_amount: z.string() })) }),
});

export function bestAmount(
  records: readonly { destination_amount: string }[],
  decimals: number
): bigint {
  return records.reduce((best, record) => {
    const amount = parseUnits(record.destination_amount, decimals);
    return amount !== null && amount > best ? amount : best;
  }, BigInt(0));
}

export async function quoteXlmFor(code: string, issuer: string, decimals: number): Promise<bigint> {
  const url = new URL(`${BROWSER_HORIZON_URL}/paths/strict-send`);
  url.searchParams.set("source_asset_type", "native");
  url.searchParams.set("source_amount", String(QUOTE_XLM));
  url.searchParams.set("destination_assets", `${code}:${issuer}`);
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Horizon answered ${response.status} for the exchange quote`);
  const parsed = paths.safeParse(await response.json());
  if (!parsed.success) throw new Error("Horizon sent a path answer that does not match its schema");
  return bestAmount(parsed.data._embedded.records, decimals);
}

export const CETES = TESTNET.collaterals.find((item) => item.code === "CETES");

export function smallestLoanNeed(config: {
  min_order: string;
  rate_cap_ticks: number;
  term_days: number;
  initial_margin_bps: number;
}): { loan: bigint; need: bigint } {
  const loan = BigInt(config.min_order);
  return {
    loan,
    need: marginRequirement(
      loan,
      config.rate_cap_ticks,
      config.term_days,
      config.initial_margin_bps
    ),
  };
}
