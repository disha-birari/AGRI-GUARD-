/**
 * RFC-5545 .ics & Google Calendar Event Builder for Spray, Drip, and PHI Reminders
 */

export interface CalendarEventSpec {
  title: string;
  description: string;
  location?: string;
  startDate: Date;
  durationMinutes?: number;
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildIcsContent(event: CalendarEventSpec): string {
  const start = event.startDate;
  const end = new Date(start.getTime() + (event.durationMinutes || 45) * 60 * 1000);
  const uid = `agriguard-${start.getTime()}-${Math.random().toString(36).slice(2, 8)}@agriguard.in`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AgriGuard//Agronomy Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    event.location ? `LOCATION:${escapeIcsText(event.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

export function downloadIcsEvent(event: CalendarEventSpec, filename = "agriguard-reminder.ics"): void {
  if (typeof window === "undefined") return;
  const content = buildIcsContent(event);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(event: CalendarEventSpec): string {
  const start = event.startDate;
  const end = new Date(start.getTime() + (event.durationMinutes || 45) * 60 * 1000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    details: event.description,
    dates: `${toIcsUtc(start)}/${toIcsUtc(end)}`,
  });
  if (event.location) params.set("location", event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
