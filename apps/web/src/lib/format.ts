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

export function approxDuration(seconds: number): string {
  if (seconds < 90) return `${Math.round(seconds)} seconds`;
  const minutes = seconds / 60;
  if (minutes < 90) return `${Math.round(minutes)} minutes`;
  const hours = minutes / 60;
  if (hours < 36) return `${Math.round(hours)} hours`;
  return `${Math.round(hours / 24)} days`;
}
