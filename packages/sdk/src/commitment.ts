import { Address, hash } from "@stellar/stellar-sdk";

const DOMAIN_TAG = new TextEncoder().encode("usance.commit.v2");
const SALT_LENGTH = 32;
const U32_MAX = 0xffff_ffff;

export type Side = "Offer" | "Bid";

export type AuctionKey = { auctionId: number } | { scheduleId: number; slot: number };

export interface Seal {
  networkPassphrase: string;
  auction: string;
  key: AuctionKey;
  owner: string;
  side: Side;
  rateTick: number;
  salt: Uint8Array;
}

function u32(name: string, value: number): Uint8Array {
  if (!Number.isInteger(value) || value < 0 || value > U32_MAX) {
    throw new RangeError(`${name} must be an integer from 0 to ${U32_MAX}`);
  }
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, false);
  return bytes;
}

function keyBytes(key: AuctionKey): Uint8Array {
  if ("auctionId" in key) {
    return concat([Uint8Array.of(0), u32("auctionId", key.auctionId)]);
  }
  return concat([Uint8Array.of(1), u32("scheduleId", key.scheduleId), u32("slot", key.slot)]);
}

function addressXdr(address: string): Uint8Array {
  return new Uint8Array(new Address(address).toScVal().toXDR());
}

function concat(parts: Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

export function commitment(seal: Seal): Uint8Array {
  if (seal.salt.length !== SALT_LENGTH) {
    throw new RangeError(`salt must be ${SALT_LENGTH} bytes`);
  }
  return hash(
    concat([
      DOMAIN_TAG,
      hash(seal.networkPassphrase),
      addressXdr(seal.auction),
      keyBytes(seal.key),
      addressXdr(seal.owner),
      Uint8Array.of(seal.side === "Offer" ? 0 : 1),
      u32("rateTick", seal.rateTick),
      seal.salt,
    ])
  );
}

export function newSalt(): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
}
