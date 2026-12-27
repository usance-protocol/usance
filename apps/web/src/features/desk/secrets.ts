export interface OrderSecret {
  commitment: string;
  auctionId: number | null;
  calendar?: { scheduleId: number; slot: number };
  side: "Offer" | "Bid";
  rateTick: number;
  salt: string;
  automatic: boolean;
  amount: string;
  at: number;
}

const PREFIX = "usance-desk-orders:";
const EMPTY: readonly OrderSecret[] = [];
const cache = new Map<string, readonly OrderSecret[]>();
const listeners = new Set<() => void>();

export const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export function fromHex(hex: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})+$/.test(hex)) throw new Error("not a hex string");
  return Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
}

function isSecret(value: unknown): value is OrderSecret {
  if (typeof value !== "object" || value === null) return false;
  return (
    typeof Reflect.get(value, "commitment") === "string" &&
    (typeof Reflect.get(value, "auctionId") === "number" ||
      Reflect.get(value, "auctionId") === null) &&
    typeof Reflect.get(value, "rateTick") === "number" &&
    typeof Reflect.get(value, "salt") === "string"
  );
}

export function readSecrets(address: string): readonly OrderSecret[] {
  const known = cache.get(address);
  if (known !== undefined) return known;
  let secrets: readonly OrderSecret[] = EMPTY;
  try {
    const raw = globalThis.localStorage?.getItem(PREFIX + address) ?? null;
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    secrets = Array.isArray(parsed) ? parsed.filter(isSecret) : EMPTY;
  } catch (error) {
    console.warn("the saved order secrets could not be read", error);
  }
  cache.set(address, secrets);
  return secrets;
}

export function saveSecret(address: string, secret: OrderSecret) {
  const next = [
    secret,
    ...readSecrets(address).filter((item) => item.commitment !== secret.commitment),
  ];
  cache.set(address, next);
  try {
    globalThis.localStorage?.setItem(PREFIX + address, JSON.stringify(next));
  } catch (error) {
    console.error(
      "the order secret could not be saved in this browser; keep the downloaded file",
      error
    );
  }
  for (const listener of listeners) listener();
}

export function subscribeSecrets(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function secretFile(address: string, secret: OrderSecret): Blob {
  return new Blob(
    [
      JSON.stringify(
        {
          what: "Usance order secret. Anyone with this file can reveal this order's rate, so keep it private until the reveal window.",
          network: "Stellar Testnet",
          owner: address,
          ...secret,
        },
        null,
        2
      ),
    ],
    { type: "application/json" }
  );
}

export function downloadSecret(address: string, secret: OrderSecret) {
  const url = URL.createObjectURL(secretFile(address, secret));
  const link = document.createElement("a");
  link.href = url;
  link.download = `usance-order-${secret.auctionId ?? "queued"}-${secret.commitment.slice(0, 8)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
