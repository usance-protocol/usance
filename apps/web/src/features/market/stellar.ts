import { cacheLife } from "next/cache";
import { z } from "zod";
import { COLLATERAL, LOAN_ASSETS } from "./catalog";

const HORIZON = "https://horizon.stellar.org";

const Record = z.object({
  asset_code: z.string(),
  asset_issuer: z.string(),
  balances: z.object({ authorized: z.string() }),
  accounts: z.object({ authorized: z.number() }),
  contracts_amount: z.string().optional(),
  liquidity_pools_amount: z.string().optional(),
  contract_id: z.string().optional(),
});
const Page = z.object({ _embedded: z.object({ records: z.array(Record) }) });

export interface StellarAsset {
  code: string;
  supply: bigint;
  holders: number;
  contract: string | null;
}

export function stroops(amount: string): bigint {
  const [whole = "0", fraction = ""] = amount.split(".");
  return BigInt(whole) * BigInt(10_000_000) + BigInt(fraction.padEnd(7, "0").slice(0, 7));
}

async function readOne(code: string, issuer: string): Promise<StellarAsset | null> {
  const url = `${HORIZON}/assets?asset_code=${encodeURIComponent(code)}&asset_issuer=${encodeURIComponent(issuer)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Horizon answered ${response.status} for ${code}`);
  const record = Page.parse(await response.json())._embedded.records[0];
  if (!record) return null;
  const supply =
    stroops(record.balances.authorized) +
    stroops(record.contracts_amount ?? "0") +
    stroops(record.liquidity_pools_amount ?? "0");
  return {
    code,
    supply,
    holders: record.accounts.authorized,
    contract: record.contract_id ?? null,
  };
}

export async function getStellarAssets(): Promise<StellarAsset[]> {
  "use cache";
  cacheLife("hours");
  const listed = [...LOAN_ASSETS, ...COLLATERAL].flatMap((asset) =>
    asset.issuerAccount ? [{ code: asset.code, issuer: asset.issuerAccount }] : []
  );
  const settled = await Promise.allSettled(
    listed.map((asset) => readOne(asset.code, asset.issuer))
  );
  return settled.flatMap((result, index) => {
    if (result.status === "fulfilled") return result.value ? [result.value] : [];
    console.warn(`Horizon read failed for ${listed[index]?.code}`, result.reason);
    return [];
  });
}
