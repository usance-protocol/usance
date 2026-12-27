export type AuctionStatusName = "Open" | "Cleared" | "Failed" | "Cancelled";

export type Phase =
  "Pending" | "Commit" | "Reveal" | "Clearable" | Exclude<AuctionStatusName, "Open">;

export function phaseOf(
  row: { status: AuctionStatusName; commitStart: number; commitEnd: number; revealEnd: number },
  now: number
): Phase {
  if (row.status !== "Open") return row.status;
  if (now < row.commitStart) return "Pending";
  if (now < row.commitEnd) return "Commit";
  if (now < row.revealEnd) return "Reveal";
  return "Clearable";
}
