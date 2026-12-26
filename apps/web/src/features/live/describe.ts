import { fixedPoint } from "@/lib/format";

const PLACES = 4;
const SECONDS_PER_LEDGER = 5;

export function priceText(price: { value: bigint; decimals: number }): string {
  return fixedPoint(price.value, price.decimals, PLACES);
}

export function delayText(ledgers: number): string {
  const minutes = Math.round((ledgers * SECONDS_PER_LEDGER) / 60);
  if (minutes < 120) return `About ${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `About ${hours} hours`;
  return `About ${Math.round(hours / 24)} days`;
}
