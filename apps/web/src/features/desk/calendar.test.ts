import { describe, expect, it } from "vitest";
import { googleCalendarUrl } from "./calendar";

const EVENT = {
  start: 1798826400,
  end: 1798898400,
  summary: "Usance: 28-day auctions take orders",
  description: "Orders close at 14:00 UTC & rates are revealed by 18:00 UTC.",
  url: "https://usance-p.vercel.app/desk/schedule",
};

describe("a Google Calendar link", () => {
  const url = new URL(googleCalendarUrl(EVENT));

  it("opens Google Calendar's new-event form", () => {
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
  });

  it("fills in the title, the times in UTC and the details with a link back", () => {
    expect(url.searchParams.get("text")).toBe(EVENT.summary);
    expect(url.searchParams.get("dates")).toBe("20270101T180000Z/20270102T140000Z");
    expect(url.searchParams.get("details")).toBe(`${EVENT.description}\n\n${EVENT.url}`);
  });

  it("escapes characters that would break the link", () => {
    expect(googleCalendarUrl(EVENT)).not.toContain("&rates");
    expect(googleCalendarUrl(EVENT)).toContain("%26");
  });
});
