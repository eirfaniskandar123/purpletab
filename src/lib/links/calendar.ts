/**
 * Calendar events: an .ics file (RFC 5545) and add-to-calendar links for Google Calendar and Outlook.com.
 * Dates are plain "2027-01-14" strings and times "18:30", read in the event's time zone.
 */

export type Repeat = "" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export interface CalendarEvent {
  title: string;
  /** "YYYY-MM-DD" */
  startDate: string;
  /** "HH:MM", ignored for all-day events. */
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  /** An IANA time zone, like "Europe/London". */
  timeZone: string;
  location: string;
  details: string;
  /** Minutes before the start; 0 for none. */
  reminder: number;
  repeat: Repeat;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const parts = (date: string) => date.split("-").map(Number) as [number, number, number];
const hm = (time: string) => (time || "00:00").split(":").map(Number) as [number, number];

/** How far a time zone is ahead of UTC at a moment, in minutes. */
function offset(utcMs: number, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return (asUtc - utcMs) / 60000;
}

/** The UTC moment of a wall-clock time in a time zone. */
export function zonedToUtc(date: string, time: string, tz: string) {
  const [y, m, d] = parts(date);
  const [h, mi] = hm(time);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offset(guess, tz) * 60000;
  // Once more, for times near a clock change.
  t = guess - offset(t, tz) * 60000;
  return new Date(t);
}

const utcStamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const dateStamp = (date: string) => date.replace(/-/g, "");
const localStamp = (date: string, time: string) => `${dateStamp(date)}T${time.replace(":", "")}00`;

/** The day after a "YYYY-MM-DD" date: all-day events end on the next day, not included. */
export function nextDay(date: string) {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Start and end as moments, or an error to show. */
export function checkEvent(e: CalendarEvent): { ok: true; start: Date; end: Date } | { ok: false; error: string } {
  if (!e.startDate) return { ok: false, error: "Pick the day it starts." };
  const endDate = e.endDate || e.startDate;
  if (e.allDay) {
    if (endDate < e.startDate) return { ok: false, error: "It ends before it starts. Check the end date." };
    return { ok: true, start: zonedToUtc(e.startDate, "00:00", "UTC"), end: zonedToUtc(nextDay(endDate), "00:00", "UTC") };
  }
  const start = zonedToUtc(e.startDate, e.startTime, e.timeZone);
  const end = zonedToUtc(endDate, e.endTime || e.startTime, e.timeZone);
  if (end < start) return { ok: false, error: "It ends before it starts. Check the end date and time." };
  return { ok: true, start, end };
}

/** Text in an .ics value: backslash, ; , and new lines escaped. */
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines of an .ics file are folded at 75 bytes, never inside a character. */
function fold(line: string) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** One event of an .ics file. A one-off event is saved in UTC; a repeating one keeps its time zone, so it follows clock changes. */
function eventLines(e: CalendarEvent, uid: string, now: Date): string[] {
  const c = checkEvent(e);
  if (!c.ok) throw new Error(c.error);
  const endDate = e.endDate || e.startDate;
  const when = e.allDay
    ? [`DTSTART;VALUE=DATE:${dateStamp(e.startDate)}`, `DTEND;VALUE=DATE:${dateStamp(nextDay(endDate))}`]
    : e.repeat
      ? [`DTSTART;TZID=${e.timeZone}:${localStamp(e.startDate, e.startTime)}`, `DTEND;TZID=${e.timeZone}:${localStamp(endDate, e.endTime || e.startTime)}`]
      : [`DTSTART:${utcStamp(c.start)}`, `DTEND:${utcStamp(c.end)}`];
  return [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    ...when,
    `SUMMARY:${icsText(e.title.trim() || "Event")}`,
    ...(e.location.trim() ? [`LOCATION:${icsText(e.location.trim())}`] : []),
    ...(e.details.trim() ? [`DESCRIPTION:${icsText(e.details.trim())}`] : []),
    ...(e.repeat ? [`RRULE:FREQ=${e.repeat}`] : []),
    ...(e.reminder > 0 ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(e.title.trim() || "Event")}`, `TRIGGER:-PT${e.reminder}M`, "END:VALARM"] : []),
    "END:VEVENT",
  ];
}

/** One .ics file with several events. An event keeps its place in the calendar when its uid stays the same. */
export function makeIcsMany(events: { event: CalendarEvent; uid: string }[], now = new Date(), maker = "Calendar event maker") {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//LocalTab//${maker}//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events.flatMap(({ event, uid }) => eventLines(event, uid, now)),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** The .ics file for one event. */
export const makeIcs = (e: CalendarEvent, uid: string, now = new Date()) => makeIcsMany([{ event: e, uid }], now);

/** A Google Calendar "add event" link. */
export function googleLink(e: CalendarEvent) {
  const c = checkEvent(e);
  if (!c.ok) return "";
  const dates = e.allDay ? `${dateStamp(e.startDate)}/${dateStamp(nextDay(e.endDate || e.startDate))}` : `${utcStamp(c.start)}/${utcStamp(c.end)}`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title.trim() || "Event", dates });
  if (e.details.trim()) q.set("details", e.details.trim());
  if (e.location.trim()) q.set("location", e.location.trim());
  if (!e.allDay) q.set("ctz", e.timeZone);
  if (e.repeat) q.set("recur", `RRULE:FREQ=${e.repeat}`);
  return `https://calendar.google.com/calendar/render?${q.toString().replace(/\+/g, "%20")}`;
}

/** An Outlook.com "add event" link. Outlook links can't repeat or remind. */
export function outlookLink(e: CalendarEvent) {
  const c = checkEvent(e);
  if (!c.ok) return "";
  const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");
  const q = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: e.title.trim() || "Event",
    startdt: e.allDay ? e.startDate : iso(c.start),
    enddt: e.allDay ? nextDay(e.endDate || e.startDate) : iso(c.end),
    allday: String(e.allDay),
  });
  if (e.details.trim()) q.set("body", e.details.trim());
  if (e.location.trim()) q.set("location", e.location.trim());
  return `https://outlook.live.com/calendar/0/action/compose?${q.toString().replace(/\+/g, "%20")}`;
}

/** A file name from the event name: "Open studio evening" → "open-studio-evening.ics". */
export const icsName = (title: string) =>
  `${
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60) || "event"
  }.ics`;
