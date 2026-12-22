export interface CalendarView {
  id: number;
  purchase: string;
  collateral: string;
  termDays: number;
  firstCommitStart: bigint;
  every: bigint;
  openAhead: bigint;
  slots: number;
  ended: boolean;
}

export interface TrackedCalendar {
  view: CalendarView;
  nextSlot: number;
}

export function commitStart(view: CalendarView, slot: number): bigint {
  return view.firstCommitStart + view.every * BigInt(slot);
}

export function upcomingSlot(calendar: TrackedCalendar, now: bigint): number | null {
  const { view } = calendar;
  let slot = calendar.nextSlot;
  if (now >= view.firstCommitStart) {
    const passed = Number((now - view.firstCommitStart) / view.every) + 1;
    slot = Math.max(slot, passed);
  }
  return slot < view.slots ? slot : null;
}

export function dueSlot(calendar: TrackedCalendar, now: bigint): number | null {
  if (calendar.view.ended) {
    return null;
  }
  const slot = upcomingSlot(calendar, now);
  if (slot === null) {
    return null;
  }
  const opensAt = commitStart(calendar.view, slot) - calendar.view.openAhead;
  return now >= opensAt ? slot : null;
}

export function isFinished(calendar: TrackedCalendar, now: bigint): boolean {
  return calendar.view.ended || upcomingSlot(calendar, now) === null;
}
