import { utcTime } from "@/lib/format";

export function orderNote(
  order: { rateTick: number | null; sealed: string | null },
  commitEnd: number,
  now: number
): string {
  if (order.rateTick !== null) return `at ${(order.rateTick / 100).toFixed(2)}%`;
  if (order.sealed !== null) return "Reveals automatically";
  return now < commitEnd ? `You reveal it from ${utcTime(commitEnd)}` : "You reveal it now";
}
