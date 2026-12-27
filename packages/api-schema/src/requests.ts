import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";
import { auctionStatus, id, MAX_LIMIT } from "./index.js";

export const address = z
  .string()
  .refine((value) => StrKey.isValidEd25519PublicKey(value) || StrKey.isValidContract(value), {
    message: "not a Stellar account or contract address",
  });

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

export const faucetBody = z.object({
  address: z.string().refine((value) => StrKey.isValidEd25519PublicKey(value), {
    message: "not a Stellar account address",
  }),
});
