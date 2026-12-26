export function shortAddress(address: string, head = 6, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function explorerContractUrl(network: "testnet" | "public", contractId: string): string {
  return `https://stellar.expert/explorer/${network}/contract/${contractId}`;
}

const NETWORKS = new Map<string, "testnet" | "public">([
  ["Test SDF Network ; September 2015", "testnet"],
  ["Public Global Stellar Network ; September 2015", "public"],
]);

export function networkName(passphrase: string): "testnet" | "public" | null {
  return NETWORKS.get(passphrase) ?? null;
}

export function fixedPoint(value: bigint, decimals: number, places: number): string {
  const scale = BigInt(10) ** BigInt(decimals);
  const step = BigInt(10) ** BigInt(places);
  const sign = value < BigInt(0) ? "-" : "";
  const magnitude = value < BigInt(0) ? -value : value;
  const whole = magnitude / scale;
  const shown = (magnitude * step) / scale - whole * step;
  const text = whole.toLocaleString("en-US");
  return places === 0
    ? `${sign}${text}`
    : `${sign}${text}.${shown.toString().padStart(places, "0")}`;
}

const UTC = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const UTC_DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function utcTime(seconds: number): string {
  return `${UTC.format(new Date(seconds * 1000))} UTC`;
}

export function utcDay(seconds: number): string {
  return UTC_DAY.format(new Date(seconds * 1000));
}
