import { CIRCLE, STELLAR_DOMAIN } from "./config";
import { isStellarRecipient, toBytes32 } from "./encode";

export interface InboundTransfer {
  amount: bigint;
  fee: bigint;
  recipient: string;
}

const HEADER_BYTES = 148;
const BODY_BYTES = 228;
const HOOK_HEADER = 32;

export function readTransfer(message: string): InboundTransfer {
  if (!/^0x(?:[0-9a-fA-F]{2})*$/.test(message)) throw new Error("The message is not hex bytes.");
  const hex = message.slice(2).toLowerCase();
  if (hex.length < (HEADER_BYTES + BODY_BYTES) * 2) throw new Error("The message is too short.");
  const at = (offset: number, bytes: number) => hex.slice(offset * 2, (offset + bytes) * 2);
  const forwarder = toBytes32(CIRCLE.forwarder).slice(2);

  if (Number.parseInt(at(8, 4), 16) !== STELLAR_DOMAIN) {
    throw new Error("This transfer is not going to Stellar.");
  }
  const caller = at(108, 32);
  const mintRecipient = at(HEADER_BYTES + 36, 32);
  if (caller !== forwarder || mintRecipient !== forwarder) {
    throw new Error("This transfer is not addressed to Circle's Stellar forwarder.");
  }
  const amount = BigInt(`0x${at(HEADER_BYTES + 68, 32)}`);
  const fee = BigInt(`0x${at(HEADER_BYTES + 164, 32)}`);

  const hook = hex.slice((HEADER_BYTES + BODY_BYTES) * 2);
  const length = hook.length >= HOOK_HEADER * 2 ? Number.parseInt(hook.slice(56, 64), 16) : 0;
  const recipientHex = hook.slice(HOOK_HEADER * 2, (HOOK_HEADER + length) * 2);
  const recipient = new TextDecoder().decode(
    Uint8Array.from(recipientHex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16))
  );
  if (length === 0 || !isStellarRecipient(recipient)) {
    throw new Error("The transfer has no readable Stellar recipient.");
  }
  return { amount, fee, recipient };
}
