export interface CalendarEvent {
  start: number;
  end: number;
  summary: string;
  description: string;
  url: string;
}

const stamp = (seconds: number) =>
  new Date(seconds * 1000)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.summary,
    dates: `${stamp(event.start)}/${stamp(event.end)}`,
    details: `${event.description}\n\n${event.url}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
