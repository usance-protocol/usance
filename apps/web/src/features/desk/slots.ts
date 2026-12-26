import type { Calendar } from "@usance/api-schema";

export interface Slot {
  slot: number;
  commitStart: number;
  commitEnd: number;
}

export function nextSlot(calendar: Calendar, now: number): Slot | null {
  const every = Number(calendar.schedule.every);
  const firstStart = Number(calendar.schedule.first.commit_start);
  const firstEnd = Number(calendar.schedule.first.commit_end);
  const opened = new Set(calendar.opened.map((item) => item.slot));
  const from = now <= firstStart ? 0 : Math.ceil((now - firstStart) / every);
  for (let slot = from; slot < calendar.schedule.slots; slot += 1) {
    if (!opened.has(slot)) {
      return { slot, commitStart: firstStart + slot * every, commitEnd: firstEnd + slot * every };
    }
  }
  return null;
}
