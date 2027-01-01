import type { Calendar } from "@usance/api-schema";

const DAY = 86_400;

export interface Slot {
  slot: number;
  commitStart: number;
  commitEnd: number;
}

export interface SlotWindow extends Slot {
  opensFrom: number;
  revealEnd: number;
}

export type SlotState = "planned" | "opening" | "opened" | "missed" | "paused";

export interface ScheduledSlot extends SlotWindow {
  state: SlotState;
  auctionId: number | null;
}

export function slotWindow(calendar: Calendar, slot: number): SlotWindow {
  const { first, every, open_ahead } = calendar.schedule;
  const shift = Number(every) * slot;
  const commitStart = Number(first.commit_start) + shift;
  return {
    slot,
    opensFrom: commitStart - Number(open_ahead),
    commitStart,
    commitEnd: Number(first.commit_end) + shift,
    revealEnd: Number(first.reveal_end) + shift,
  };
}

export function slotsBetween(
  calendar: Calendar,
  { now, from, to, paused }: { now: number; from: number; to: number; paused: boolean }
): ScheduledSlot[] {
  const every = Number(calendar.schedule.every);
  const firstStart = Number(calendar.schedule.first.commit_start);
  const length = Number(calendar.schedule.first.reveal_end) - firstStart;
  const opened = new Map(calendar.opened.map((item) => [item.slot, item.auctionId]));
  const lowest = Math.max(0, Math.ceil((from - length - firstStart) / every));
  const found: ScheduledSlot[] = [];
  for (let slot = lowest; slot < calendar.schedule.slots; slot += 1) {
    const window = slotWindow(calendar, slot);
    if (window.opensFrom > to) break;
    if (window.revealEnd < from) continue;
    const auctionId = opened.get(slot) ?? null;
    const state: SlotState =
      auctionId !== null
        ? "opened"
        : now >= window.commitStart
          ? "missed"
          : paused
            ? "paused"
            : now >= window.opensFrom
              ? "opening"
              : "planned";
    found.push({ ...window, state, auctionId });
  }
  return found;
}

export function nextSlot(calendar: Calendar, now: number): Slot | null {
  const every = Number(calendar.schedule.every);
  const firstStart = Number(calendar.schedule.first.commit_start);
  const opened = new Set(calendar.opened.map((item) => item.slot));
  const from = now <= firstStart ? 0 : Math.ceil((now - firstStart) / every);
  for (let slot = from; slot < calendar.schedule.slots; slot += 1) {
    if (!opened.has(slot)) {
      const { commitStart, commitEnd } = slotWindow(calendar, slot);
      return { slot, commitStart, commitEnd };
    }
  }
  return null;
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const HOUR = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function cadence(calendar: Calendar): string {
  const every = Number(calendar.schedule.every);
  const start = new Date(Number(calendar.schedule.first.commit_start) * 1000);
  const at = `at ${HOUR.format(start)} UTC`;
  if (every === DAY) return `Every day ${at}`;
  if (every === 7 * DAY) return `Every ${WEEKDAY.format(start)} ${at}`;
  if (every % DAY === 0) return `Every ${every / DAY} days ${at}`;
  return `Every ${Math.round(every / 3600)} hours`;
}

export function maturityOf(revealEnd: number, termDays: number): number {
  return revealEnd + termDays * DAY;
}

export function repayUntil(maturity: number, repurchaseWindow: number): number {
  return maturity + repurchaseWindow;
}
