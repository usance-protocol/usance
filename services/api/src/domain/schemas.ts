import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";

export const MAX_LIMIT = 100;

const integer = z.string().regex(/^-?\d+$/);
const id = z.coerce.number().int().min(0).max(0xffff_ffff);
const auctionStatus = z.enum(["Open", "Cleared", "Failed", "Cancelled"]);

export const address = z
  .string()
  .refine((value) => StrKey.isValidEd25519PublicKey(value) || StrKey.isValidContract(value), {
    message: "not a Stellar account or contract address",
  });

const liquidation = z.object({
  buf_bps: z.number(),
  cut_bps: z.number(),
  step: integer,
  tail: integer,
  cusp_bps: z.number(),
  penalty_bps: z.number(),
  starter_share_bps: z.number(),
  dust: integer,
  cap: integer,
});

const termsShape = {
  purchase_token: z.string(),
  collateral_token: z.string(),
  term_days: z.number(),
  rate_cap_ticks: z.number(),
  min_funding: integer,
  min_order: integer,
  bond_bps: z.number(),
  initial_margin_bps: z.number(),
  maintenance_margin_bps: z.number(),
  servicing_fee_bps: z.number(),
  repurchase_window: integer,
  liquidation,
};

const window = { commit_start: integer, commit_end: integer, reveal_end: integer };

export const terms = z.object(termsShape);
export const config = z.object({ ...termsShape, ...window, oracle: z.string() });
export const schedule = z.object({
  purchase_token: z.string(),
  collateral_token: z.string(),
  term_days: z.number(),
  first: z.object(window),
  every: integer,
  open_ahead: integer,
  slots: z.number(),
});
export const params = z.object({
  purchase_token: z.string(),
  collateral_token: z.string(),
  oracle: z.string(),
  purchase_decimals: z.number(),
  collateral_decimals: z.number(),
  maturity: integer,
  window_end: integer,
  initial_margin_bps: z.number(),
  maintenance_margin_bps: z.number(),
  principal: integer,
  liquidation,
});

export const auctionSummary = z.object({
  id: z.number(),
  status: auctionStatus,
  termDays: z.number(),
  purchaseToken: z.string(),
  collateralToken: z.string(),
  commitStart: integer,
  commitEnd: integer,
  revealEnd: integer,
  rateTick: z.number().nullable(),
  matched: integer.nullable(),
  nextOrderId: z.number(),
  createdLedger: z.number(),
});

export const order = z.object({
  auctionId: z.number(),
  orderId: z.number(),
  owner: z.string(),
  side: z.enum(["Offer", "Bid"]),
  amount: integer,
  collateral: integer,
  bond: integer,
  status: z.string(),
  rateTick: z.number().nullable(),
  fill: integer.nullable(),
  obligation: integer.nullable(),
  fee: integer.nullable(),
  bondForfeited: integer.nullable(),
  sealed: z.string().nullable(),
});

export const transaction = z.object({
  event: z.string(),
  txHash: z.string(),
  ledger: z.number(),
  closedAt: integer,
});

export const auctionDetail = auctionSummary.extend({
  config,
  orders: z.array(order),
  transactions: z.array(transaction),
});

export const rate = z.object({
  auctionId: z.number(),
  rateTick: z.number(),
  matched: integer,
  revealEnd: integer,
  ledger: z.number(),
});

export const sale = z.object({
  seriesId: z.number(),
  saleId: z.number(),
  borrower: z.string(),
  starter: z.string(),
  debt: integer,
  target: integer,
  starterShare: integer,
  lot: integer,
  top: integer,
  started: integer,
  open: z.boolean(),
  surplus: integer.nullable(),
  shortfall: integer.nullable(),
});

export const series = z.object({
  id: z.number(),
  claimToken: z.string(),
  params,
  lent: integer,
  borrowed: integer,
  debt: integer,
  collected: integer,
  claims: integer,
  onSale: integer,
  openSales: z.number(),
  nextSaleId: z.number(),
  recoveredCash: integer,
  recoveredClaims: integer,
  sales: z.array(sale),
});

export const account = z.object({
  address: z.string(),
  orders: z.array(order),
  claims: z.array(z.object({ seriesId: z.number(), claimToken: z.string(), balance: integer })),
  obligations: z.array(
    z.object({ seriesId: z.number(), debt: integer, collateral: integer, status: z.string() })
  ),
  held: z.array(z.object({ market: z.string(), token: z.string(), amount: integer })),
});

export const calendar = z.object({
  scheduleId: z.number(),
  schedule,
  ended: z.boolean(),
  opened: z.array(z.object({ slot: z.number(), auctionId: z.number() })),
});

export const market = z.object({
  purchase: z.string(),
  collateral: z.string(),
  termDays: z.number(),
  terms,
  paused: z.boolean(),
});

export const status = z.object({
  network: z.string().nullable(),
  contracts: z.record(z.string(), z.string()),
  nextLedger: z.number().nullable(),
});

export const vaultQueued = z.object({
  queuedEvent: z.string(),
  lender: z.string(),
  scheduleId: z.number(),
  slot: z.number(),
  amount: integer,
});

export const vaultClaim = z.object({ lender: z.string(), seriesId: z.number(), claims: integer });

export const vaultLender = z.object({
  address: z.string(),
  bTokens: integer,
  blndPaid: integer,
  queued: z.array(vaultQueued),
  positions: z.array(
    z.object({ auctionId: z.number(), orderId: z.number(), amount: integer, bond: integer })
  ),
  claims: z.array(z.object({ seriesId: z.number(), claims: integer })),
});

export const problem = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export function page<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), next: z.string().nullable() });
}

export const limit = z.coerce.number().int().min(1).max(MAX_LIMIT).default(20);
export const cursor = z
  .string()
  .regex(/^\d{1,10}(:\d{1,10})?$/)
  .optional();
export const idParam = z.object({ id });
export const termParam = z.object({ termDays: id });
export const addressParam = z.object({ address });
export const auctionsQuery = z.object({ status: auctionStatus.optional(), limit, cursor });
export const pageQuery = z.object({ limit, cursor });
export const queuedQuery = z.object({
  scheduleId: id,
  slot: id,
  limit,
  cursor: z
    .string()
    .regex(/^\d{1,20}-\d{1,10}$/)
    .optional(),
});
export const vaultClaimsQuery = z.object({ seriesId: id, limit, cursor: address.optional() });
export const salesQuery = z.object({
  open: z.enum(["true", "false"]).optional(),
  limit,
  cursor,
});

export type AuctionStatus = z.infer<typeof auctionStatus>;
export type AuctionSummary = z.infer<typeof auctionSummary>;
export type AuctionDetail = z.infer<typeof auctionDetail>;
export type Order = z.infer<typeof order>;
export type Rate = z.infer<typeof rate>;
export type Sale = z.infer<typeof sale>;
export type Series = z.infer<typeof series>;
export type Account = z.infer<typeof account>;
export type Calendar = z.infer<typeof calendar>;
export type Market = z.infer<typeof market>;
export type Status = z.infer<typeof status>;
export type VaultQueued = z.infer<typeof vaultQueued>;
export type VaultClaim = z.infer<typeof vaultClaim>;
export type VaultLender = z.infer<typeof vaultLender>;
export interface Page<T> {
  items: T[];
  next: string | null;
}
