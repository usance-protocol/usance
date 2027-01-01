import { describe, expect, it } from "vitest";
import { calendarFile } from "./ics";

describe("a calendar file", () => {
  const text = calendarFile(
    [
      {
        uid: "usance-1-1@usance-p.vercel.app",
        start: 1798826400,
        end: 1798898400,
        summary: "Usance: CETES, 28 days, takes orders",
        description: "Orders close at 14:00 UTC; rates are revealed by 18:00 UTC, then it clears.",
        url: "https://usance-p.vercel.app/desk/schedule",
      },
    ],
    1798800000
  );

  it("is an RFC 5545 calendar with CRLF line endings", () => {
    expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "").includes("\n")).toBe(false);
  });

  it("writes times in UTC", () => {
    expect(text).toContain("DTSTART:20270101T180000Z\r\n");
    expect(text).toContain("DTEND:20270102T140000Z\r\n");
    expect(text).toContain("DTSTAMP:20270101T104000Z\r\n");
  });

  it("escapes commas and semicolons in text", () => {
    expect(text).toContain("SUMMARY:Usance: CETES\\, 28 days\\, takes orders\r\n");
    expect(text).toContain("14:00 UTC\\; rates");
  });

  it("folds lines longer than 75 octets", () => {
    for (const line of text.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(text).toContain("\r\n ");
  });

  it("holds one event per date", () => {
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(text).toContain("UID:usance-1-1@usance-p.vercel.app\r\n");
  });
});
