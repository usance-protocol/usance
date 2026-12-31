import {
  account,
  auctionDetail,
  auctionSummary,
  market,
  page,
  rate,
  status,
  vaultLender,
  type Account,
  type AuctionDetail,
  type AuctionSummary,
  type Market,
  type Rate,
  type Status,
  type VaultLender,
} from "@usance/api-schema";
import { z } from "zod";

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

export interface Api {
  status(): Promise<Status>;
  markets(): Promise<Market[]>;
  auctions(): Promise<AuctionSummary[]>;
  auction(id: number): Promise<AuctionDetail | null>;
  rates(termDays: number): Promise<Rate[]>;
  account(address: string): Promise<Account>;
  vaultLender(address: string): Promise<VaultLender | null>;
}

export function usanceApi(baseUrl: string): Api {
  async function get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
    const response = await fetch(`${baseUrl}${path}`, { headers: { accept: "application/json" } });
    if (!response.ok) {
      throw new ApiError(`Usance's API answered ${response.status} for ${path}`, response.status);
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) throw new Error(`Usance's API sent an unexpected answer for ${path}`);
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
      const next: string = cursor === null ? "" : `&cursor=${encodeURIComponent(cursor)}`;
      const answer: { items: z.infer<T>[]; next: string | null } = await get(
        `${path}?limit=${PAGE}${next}`,
        page(item)
      );
      items.push(...answer.items);
      if (answer.next === null) return items;
      cursor = answer.next;
    }
    throw new Error(`${path} has more than ${PAGE * MAX_PAGES} records`);
  }

  return {
    status: () => get("/v1/status", status),
    markets: async () => (await get("/v1/markets", z.object({ items: z.array(market) }))).items,
    auctions: () => every("/v1/auctions", auctionSummary),
    auction: (id) => orNull(get(`/v1/auctions/${id}`, auctionDetail)),
    rates: (termDays) => every(`/v1/rates/${termDays}`, rate),
    account: (address) => get(`/v1/accounts/${encodeURIComponent(address)}`, account),
    vaultLender: (address) =>
      orNull(get(`/v1/vault/lenders/${encodeURIComponent(address)}`, vaultLender)),
  };
}
