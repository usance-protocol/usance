import {
  account,
  auctionDetail,
  auctionSummary,
  calendar,
  market,
  page,
  rate,
  sale,
  series,
  status,
  vaultLender,
  type Account,
  type AuctionDetail,
  type AuctionSummary,
  type Calendar,
  type Market,
  type Rate,
  type Sale,
  type Series,
  type Status,
  type VaultLender,
} from "@usance/api-schema";
import { z } from "zod";
import { API_URL } from "@/config/api";

const PAGE = 100;
const MAX_PAGES = 20;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
  const response = await fetch(`${API_URL}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) {
    throw new ApiError(`the history API answered ${response.status} for ${path}`, response.status);
  }
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(`the history API sent an answer for ${path} that does not match its schema`);
  }
  return parsed.data;
}

async function orNull<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

async function every<T extends z.ZodType>(path: string, item: T): Promise<z.infer<T>[]> {
  const items: z.infer<T>[] = [];
  let cursor: string | null = null;
  for (let count = 0; count < MAX_PAGES; count += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const next: string = cursor === null ? "" : `&cursor=${encodeURIComponent(cursor)}`;
    const answer = await get(`${path}${separator}limit=${PAGE}${next}`, page(item));
    items.push(...answer.items);
    if (answer.next === null) return items;
    cursor = answer.next;
  }
  throw new Error(`${path} has more than ${PAGE * MAX_PAGES} records`);
}

export const historyApi = {
  auctions: (): Promise<AuctionSummary[]> => every("/v1/auctions", auctionSummary),
  auction: (id: number): Promise<AuctionDetail | null> =>
    orNull(get(`/v1/auctions/${id}`, auctionDetail)),
  rates: (termDays: number): Promise<Rate[]> => every(`/v1/rates/${termDays}`, rate),
  sales: (): Promise<Sale[]> => every("/v1/sales", sale),
  calendars: async (): Promise<Calendar[]> =>
    (await get("/v1/calendars", z.object({ items: z.array(calendar) }))).items,
  markets: async (): Promise<Market[]> =>
    (await get("/v1/markets", z.object({ items: z.array(market) }))).items,
  series: (id: number): Promise<Series | null> => orNull(get(`/v1/series/${id}`, series)),
  account: (address: string): Promise<Account> =>
    get(`/v1/accounts/${encodeURIComponent(address)}`, account),
  status: (): Promise<Status> => get("/v1/status", status),
  vaultLender: (address: string): Promise<VaultLender | null> =>
    orNull(get(`/v1/vault/lenders/${encodeURIComponent(address)}`, vaultLender)),
};
