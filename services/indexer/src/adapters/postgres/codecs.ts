import { z } from "zod";

const integer = z.codec(z.string().regex(/^-?\d+$/), z.bigint(), {
  decode: (text) => BigInt(text),
  encode: (value) => value.toString(),
});

const u32 = z.number().int().min(0).max(0xffff_ffff);

const liquidation = z.strictObject({
  buf_bps: u32,
  cap: integer,
  cusp_bps: u32,
  cut_bps: u32,
  dust: integer,
  penalty_bps: u32,
  starter_share_bps: u32,
  step: integer,
  tail: integer,
});

export const auctionConfig = z.strictObject({
  bond_bps: u32,
  collateral_token: z.string(),
  commit_end: integer,
  commit_start: integer,
  initial_margin_bps: u32,
  liquidation,
  maintenance_margin_bps: u32,
  min_funding: integer,
  min_order: integer,
  oracle: z.string(),
  purchase_token: z.string(),
  rate_cap_ticks: u32,
  repurchase_window: integer,
  reveal_end: integer,
  servicing_fee_bps: u32,
  term_days: u32,
});

export const terms = z.strictObject({
  bond_bps: u32,
  collateral_token: z.string(),
  initial_margin_bps: u32,
  liquidation,
  maintenance_margin_bps: u32,
  min_funding: integer,
  min_order: integer,
  purchase_token: z.string(),
  rate_cap_ticks: u32,
  repurchase_window: integer,
  servicing_fee_bps: u32,
  term_days: u32,
});

const window = z.strictObject({
  commit_end: integer,
  commit_start: integer,
  reveal_end: integer,
});

export const schedule = z.strictObject({
  collateral_token: z.string(),
  every: integer,
  first: window,
  open_ahead: integer,
  purchase_token: z.string(),
  slots: u32,
  term_days: u32,
});

export const seriesParams = z.strictObject({
  collateral_decimals: u32,
  collateral_token: z.string(),
  initial_margin_bps: u32,
  liquidation,
  maintenance_margin_bps: u32,
  maturity: integer,
  oracle: z.string(),
  principal: integer,
  purchase_decimals: u32,
  purchase_token: z.string(),
  window_end: integer,
});

export function toJson(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, item: unknown) => {
      if (typeof item === "bigint") {
        return item.toString();
      }
      if (item instanceof Uint8Array) {
        return Buffer.from(item).toString("hex");
      }
      if (typeof item === "object" && item !== null && Reflect.get(item, "type") === "Buffer") {
        const data: unknown = Reflect.get(item, "data");
        return Array.isArray(data) ? Buffer.from(data).toString("hex") : item;
      }
      return item;
    })
  );
}
