import { z } from "zod";

const KEY = "usance-desk-bridge:";

const Pending = z.object({
  chain: z.string(),
  burnHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
  amount: z.string().regex(/^\d+$/),
  at: z.number(),
});

export type PendingTransfer = z.infer<typeof Pending>;

export function readPending(stellarAddress: string): PendingTransfer | null {
  const raw = globalThis.localStorage?.getItem(KEY + stellarAddress) ?? null;
  if (raw === null) return null;
  try {
    const parsed = Pending.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.error("the saved transfer could not be read", error);
    return null;
  }
}

export function savePending(stellarAddress: string, pending: PendingTransfer) {
  globalThis.localStorage?.setItem(KEY + stellarAddress, JSON.stringify(Pending.parse(pending)));
}

export function clearPending(stellarAddress: string) {
  globalThis.localStorage?.removeItem(KEY + stellarAddress);
}
