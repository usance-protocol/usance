import { z } from "zod";

import type { VaultHistory } from "../ports/vault.js";

const queuedPage = z.object({
  items: z.array(z.object({ lender: z.string(), scheduleId: z.number(), slot: z.number() })),
  next: z.string().nullable(),
});
const claimsPage = z.object({
  items: z.array(z.object({ lender: z.string(), seriesId: z.number() })),
  next: z.string().nullable(),
});
const MAX_PAGES = 100;

export class ApiVaultHistory implements VaultHistory {
  readonly #base: URL;
  readonly #fetch: typeof fetch;

  constructor(base: string, fetcher: typeof fetch = globalThis.fetch) {
    this.#base = new URL(base);
    this.#fetch = fetcher;
  }

  async queued(scheduleId: number, slot: number): Promise<string[]> {
    const items = await this.#all("/v1/vault/queued", { scheduleId, slot }, queuedPage);
    return items
      .filter((item) => item.scheduleId === scheduleId && item.slot === slot)
      .map((item) => item.lender);
  }

  async holders(seriesId: number): Promise<string[]> {
    const items = await this.#all("/v1/vault/claims", { seriesId }, claimsPage);
    return items.filter((item) => item.seriesId === seriesId).map((item) => item.lender);
  }

  async #all<T>(
    path: string,
    query: Record<string, number>,
    shape: z.ZodType<{ items: T[]; next: string | null }>
  ): Promise<T[]> {
    const items: T[] = [];
    let cursor: string | null = null;
    for (let pages = 0; pages < MAX_PAGES; pages += 1) {
      const url = new URL(path, this.#base);
      for (const [name, value] of Object.entries(query)) {
        url.searchParams.set(name, String(value));
      }
      url.searchParams.set("limit", "100");
      if (cursor !== null) {
        url.searchParams.set("cursor", cursor);
      }
      const response = await this.#fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) {
        throw new Error(`${url.pathname} answered ${response.status}`);
      }
      const page = shape.parse(await response.json());
      items.push(...page.items);
      if (page.next === null) {
        return items;
      }
      cursor = page.next;
    }
    throw new Error(`${path} had more than ${MAX_PAGES} pages`);
  }
}
