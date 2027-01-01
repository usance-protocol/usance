import type { Calendar } from "@usance/api-schema";
import { describe, expect, it } from "vitest";
import { cadence, maturityOf, nextSlot, repayUntil, slotsBetween, slotWindow } from "./slots";

const WEEKLY: Calendar = {
  scheduleId: 1,
  schedule: {
    purchase_token: "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
    collateral_token: "CC72F57YTPX76HAA64JQOEGHQAPSADQWSY5DWVBR66JINPFDLNCQYHIC",
    term_days: 28,
    first: { commit_start: "1798221600", commit_end: "1798293600", reveal_end: "1798308000" },
    every: "604800",
    open_ahead: "3600",
    slots: 27,
  },
  ended: false,
  opened: [{ slot: 0, auctionId: 2 }],
};

const DAILY: Calendar = {
  ...WEEKLY,
  scheduleId: 0,
  schedule: { ...WEEKLY.schedule, term_days: 7, every: "86400", slots: 183 },
};

const FRIDAY_18 = 1798826400;

describe("a market calendar", () => {
  it("places each slot a whole number of periods after the first, as the auction contract does", () => {
    expect(slotWindow(WEEKLY, 1)).toEqual({
      slot: 1,
      opensFrom: FRIDAY_18 - 3600,
      commitStart: FRIDAY_18,
      commitEnd: 1798898400,
      revealEnd: 1798912800,
    });
    expect(new Date(FRIDAY_18 * 1000).toISOString()).toBe("2027-01-01T18:00:00.000Z");
  });

  it("calls a slot planned before its opening hour, opening inside it, and missed once orders should have started", () => {
    const at = (now: number) =>
      slotsBetween(WEEKLY, { now, from: FRIDAY_18 - 7200, to: FRIDAY_18 + 60, paused: false }).find(
        (slot) => slot.slot === 1
      )?.state;
    expect(at(FRIDAY_18 - 3601)).toBe("planned");
    expect(at(FRIDAY_18 - 1800)).toBe("opening");
    expect(at(FRIDAY_18 + 10)).toBe("missed");
  });

  it("names the auction once the slot has opened, whatever the time", () => {
    const opened: Calendar = { ...WEEKLY, opened: [...WEEKLY.opened, { slot: 1, auctionId: 40 }] };
    const slot = slotsBetween(opened, {
      now: FRIDAY_18 + 10,
      from: FRIDAY_18,
      to: FRIDAY_18 + 60,
      paused: false,
    })[0];
    expect(slot).toMatchObject({ slot: 1, state: "opened", auctionId: 40 });
  });

  it("shows a paused market's coming slots as paused, not planned", () => {
    const slot = slotsBetween(WEEKLY, {
      now: FRIDAY_18 - 7200,
      from: FRIDAY_18,
      to: FRIDAY_18 + 60,
      paused: true,
    })[0];
    expect(slot?.state).toBe("paused");
  });

  it("stops at the calendar's last slot", () => {
    const last = slotWindow(WEEKLY, 26);
    const found = slotsBetween(WEEKLY, {
      now: 0,
      from: last.commitStart,
      to: last.commitStart + 30 * 86_400,
      paused: false,
    });
    expect(found.map((slot) => slot.slot)).toEqual([26]);
  });

  it("finds the next slot to open", () => {
    expect(nextSlot(WEEKLY, FRIDAY_18 - 7200)).toMatchObject({ slot: 1, commitStart: FRIDAY_18 });
    expect(nextSlot(DAILY, FRIDAY_18 + 1)?.commitStart).toBe(FRIDAY_18 + 86_400);
  });

  it("says how often a market runs in words", () => {
    expect(cadence(WEEKLY)).toBe("Every Friday at 18:00 UTC");
    expect(cadence(DAILY)).toBe("Every day at 18:00 UTC");
  });

  it("dates maturity and the repayment deadline as the contract does, checked on auction 19", () => {
    const maturity = maturityOf(1798394400, 7);
    expect(new Date(maturity * 1000).toISOString()).toBe("2027-01-03T18:00:00.000Z");
    expect(repayUntil(maturity, 86_400)).toBe(maturity + 86_400);
  });
});
