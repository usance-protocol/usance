import { describe, expect, it } from "vitest";
import {
  FAQ,
  HOME_QUESTIONS,
  HOW_QUESTIONS,
  INSTITUTION_QUESTIONS,
  SECURITY_QUESTIONS,
} from "./questions";

describe("the questions each page shows", () => {
  const asked = new Set(FAQ.map((item) => item.q));

  it.each([
    ["home", HOME_QUESTIONS],
    ["institutions", INSTITUTION_QUESTIONS],
    ["how it works", HOW_QUESTIONS],
    ["security", SECURITY_QUESTIONS],
  ])("finds every question the %s page names", (_page, names) => {
    expect(names.filter((name) => !asked.has(name))).toEqual([]);
  });

  it("asks each question once", () => {
    expect(asked.size).toBe(FAQ.length);
  });
});
