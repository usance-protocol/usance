import { StrKey } from "@stellar/stellar-sdk";

const HOOK_HEADER = 32;
const LENGTH_OFFSET = 28;
const BPS_SCALE = BigInt(1_000_000);

function hex(bytes: Uint8Array): `0x${string}` {
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function toBytes32(contractId: string): `0x${string}` {
  if (!StrKey.isValidContract(contractId)) throw new Error("Not a Stellar contract address.");
  return hex(StrKey.decodeContract(contractId));
}

export function isStellarRecipient(address: string): boolean {
  return (
    StrKey.isValidEd25519PublicKey(address) ||
    StrKey.isValidContract(address) ||
    StrKey.isValidMed25519PublicKey(address)
  );
}

export function forwarderHookData(recipient: string): `0x${string}` {
  if (!isStellarRecipient(recipient)) throw new Error("Not a Stellar address.");
  const text = new TextEncoder().encode(recipient);
  const bytes = new Uint8Array(HOOK_HEADER + text.length);
  new DataView(bytes.buffer).setUint32(LENGTH_OFFSET, text.length, false);
  bytes.set(text, HOOK_HEADER);
  return hex(bytes);
}

export function stellarUnits(cctpAmount: bigint): bigint {
  return cctpAmount * BigInt(10);
}

export function maxFeeFor(amount: bigint, minimumFeeBps: number): bigint {
  const perMillion = BigInt(Math.ceil(minimumFeeBps * 100));
  if (perMillion === BigInt(0)) return BigInt(0);
  // Rounds up so the fee cap never falls short of Circle's minimum.
  return (amount * perMillion + BPS_SCALE - BigInt(1)) / BPS_SCALE;
}
