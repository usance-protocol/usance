import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  remember,
  setPending,
  shouldStart,
  takePending,
  TOUR_KEY,
  TOUR_STEPS,
  TOUR_VERSION,
  type TourStorage,
} from "./tour";

function memory(initial: Record<string, string> = {}): TourStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

function refusing(): TourStorage {
  const refuse = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  return { getItem: refuse, setItem: refuse, removeItem: refuse };
}

describe("when the Desk tour starts by itself", () => {
  it("starts on a first visit and never again once finished or closed", () => {
    const storage = memory();
    expect(shouldStart(storage)).toBe(true);
    remember(storage);
    expect(storage.getItem(TOUR_KEY)).toBe(TOUR_VERSION);
    expect(shouldStart(storage)).toBe(false);
  });

  it("starts once more when the steps change version", () => {
    expect(shouldStart(memory({ [TOUR_KEY]: "0" }))).toBe(true);
  });

  it("never starts by itself when storage is missing or refuses, so it cannot show on every visit", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(shouldStart(null)).toBe(false);
    expect(shouldStart(refusing())).toBe(false);
    expect(() => remember(refusing())).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("replays once when asked from another Desk page, then forgets the request", () => {
    const storage = memory();
    expect(takePending(storage)).toBe(false);
    setPending(storage);
    expect(takePending(storage)).toBe(true);
    expect(takePending(storage)).toBe(false);
  });
});

describe("the Desk tour's steps", () => {
  const sources = ["Positions.tsx", "WalletControl.tsx", "DeskShell.tsx"]
    .map((file) => readFileSync(join(__dirname, file), "utf8"))
    .join("\n");

  it("point only at elements the Desk renders", () => {
    for (const step of TOUR_STEPS) {
      if (step.target !== null) {
        const named =
          sources.includes(`data-tour="${step.target}"`) ||
          sources.includes(`tour: "${step.target}"`);
        expect(named, step.target).toBe(true);
      }
    }
  });

  it("open with a welcome and stay short", () => {
    expect(TOUR_STEPS[0]?.target).toBeNull();
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(6);
    for (const step of TOUR_STEPS) {
      expect(step.description.length).toBeLessThanOrEqual(180);
    }
  });
});
