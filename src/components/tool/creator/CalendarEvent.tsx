"use client";

import { Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { DateRangePicker, daysBetween, formatLength, formatTime, fromIso, shiftIso, TimePicker, toIso, uses12h } from "@/components/ui/date-picker";
import { Input, Textarea } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { downloadBlob } from "@/lib/image/process";
import { type CalendarEvent as Ev, checkEvent, googleLink, icsName, makeIcs, outlookLink, type Repeat } from "@/lib/links/calendar";
import { cn } from "@/lib/utils";
import { Card, Field, Note, SPLIT, Toggle } from "./parts";

const REMINDERS = [
  { value: "0", label: "None" },
  { value: "10", label: "10 minutes before" },
  { value: "30", label: "30 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "1440", label: "1 day before" },
  { value: "10080", label: "1 week before" },
];
const REPEATS: { value: Repeat | "none"; label: string }[] = [
  { value: "none", label: "Doesn't repeat" },
  { value: "DAILY", label: "Every day" },
  { value: "WEEKLY", label: "Every week" },
  { value: "MONTHLY", label: "Every month" },
  { value: "YEARLY", label: "Every year" },
];

const toMin = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (n: number) => {
  const t = ((n % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
/** Minutes from the start to the end, across days. */
const lengthOf = (e: Ev) => daysBetween(e.startDate, e.endDate) * 1440 + toMin(e.endTime) - toMin(e.startTime);
const LENGTHS = [30, 60, 90, 120, 180];
const shortDay = (iso: string) => fromIso(iso)?.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) ?? "";

/** UTC+05:30 for a time zone, now. */
function offsetLabel(tz: string) {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(new Date()).find((x) => x.type === "timeZoneName")?.value ?? "";
    return p.replace("GMT", "UTC").replace(/^UTC$/, "UTC+00:00");
  } catch {
    return "";
  }
}

const EMPTY: Ev = { title: "", startDate: "", startTime: "18:00", endDate: "", endTime: "19:00", allDay: false, timeZone: "UTC", location: "", details: "", reminder: 60, repeat: "" };

export function CalendarEvent() {
  const [e, setE] = useState<Ev>(EMPTY);
  const [h12, setH12] = useState(false);
  // Whether the end was moved to the next day by itself, because the end time came before the start.
  const [overnight, setOvernight] = useState(false);
  const [zones, setZones] = useState<{ value: string; label: string; meta: string }[]>([]);

  // Start on the next whole hour today, in this device's time zone. Done after loading, so the page matches the server's.
  useEffect(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
    const start = `${String(next.getHours()).padStart(2, "0")}:00`;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const end = new Date(next.getTime() + 3600000);
    setE((x) => ({ ...x, startDate: toIso(next), endDate: toIso(end), startTime: start, endTime: fromMin(toMin(start) + 60), timeZone: tz }));
    setOvernight(toIso(end) !== toIso(next));
    setH12(uses12h());
    const all = (Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [tz];
    setZones([...new Set([tz, "UTC", ...all])].map((z) => ({ value: z, label: z.replace(/_/g, " "), meta: offsetLabel(z) })));
  }, []);

  const set = (p: Partial<Ev>) => setE((x) => ({ ...x, ...p }));
  /** Put the end `minutes` after the start, on whichever day that lands. */
  const endAfter = (x: Ev, minutes: number): Partial<Ev> => {
    const abs = toMin(x.startTime) + minutes;
    return { endDate: shiftIso(x.startDate, Math.floor(abs / 1440)), endTime: fromMin(abs) };
  };
  const setDates = (startDate: string, endDate: string) => {
    // One day with an end time before the start: the event runs past midnight.
    const past = startDate === endDate && !e.allDay && toMin(e.endTime) <= toMin(e.startTime);
    setOvernight(past);
    set({ startDate, endDate: past ? shiftIso(startDate, 1) : endDate });
  };
  // A new start keeps the event's length, like most calendars.
  const setStartTime = (startTime: string) => {
    const len = lengthOf(e);
    const next = { ...e, startTime };
    const p = endAfter(next, len > 0 ? len : 60);
    if (overnight || e.startDate === e.endDate) setOvernight(p.endDate !== e.startDate);
    set({ startTime, ...p });
  };
  const setEndTime = (endTime: string) => {
    if (e.startDate === e.endDate && toMin(endTime) <= toMin(e.startTime)) {
      setOvernight(true);
      set({ endTime, endDate: shiftIso(e.startDate, 1) });
    } else if (overnight && daysBetween(e.startDate, e.endDate) === 1 && toMin(endTime) > toMin(e.startTime)) {
      setOvernight(false);
      set({ endTime, endDate: e.startDate });
    } else set({ endTime });
  };
  const setLength = (minutes: number) => {
    const p = endAfter(e, minutes);
    setOvernight(p.endDate !== e.startDate);
    set(p);
  };
  const setAllDay = (allDay: boolean) => {
    if (allDay && overnight) {
      setOvernight(false);
      set({ allDay, endDate: e.startDate });
    } else set({ allDay });
  };

  const check = e.startDate ? checkEvent(e) : null;
  const ok = !!check?.ok;
  const ics = useMemo(() => (ok ? makeIcs(e, "preview") : ""), [ok, e]);
  const g = ok ? googleLink(e) : "";
  const o = ok ? outlookLink(e) : "";
  const save = () => {
    const file = makeIcs(e, `${crypto.randomUUID()}@localtab.cc`);
    downloadBlob(new Blob([file], { type: "text/calendar;charset=utf-8" }), icsName(e.title));
  };

  const day = fromIso(e.startDate);
  const zoneName = e.timeZone.split("/").pop()!.replace(/_/g, " ");
  const multi = !!e.endDate && e.endDate !== e.startDate;
  const len = e.startDate ? lengthOf(e) : 0;
  const endDay = fromIso(e.endDate);
  const when = e.allDay
    ? multi && endDay
      ? `All day, to ${endDay.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`
      : "All day"
    : `${formatTime(e.startTime, h12)} to ${multi && endDay ? `${endDay.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ` : ""}${formatTime(e.endTime, h12)}${len > 0 ? ` (${formatLength(len)})` : ""} · ${zoneName} time`;

  return (
    <div className={SPLIT}>
      <Card label="Event">
        <Field id="ce-title" label="Event name">
          <Input id="ce-title" value={e.title} onChange={(x) => set({ title: x.target.value })} placeholder="Open studio evening" className="text-[15px]" />
        </Field>
        <Toggle id="ce-allday" label="All day" checked={e.allDay} onChange={setAllDay} />
        <Field label={multi ? "Dates" : "Date"} hint={multi ? "Pick one day, then Done, to make it a one-day event again." : "Pick a second day for an event over several days."}>
          <DateRangePicker id="ce-date" label={multi ? "Dates" : "Date"} start={e.startDate} end={e.endDate} onChange={setDates} />
        </Field>
        {!e.allDay && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={multi ? `Starts ${shortDay(e.startDate)} at` : "Starts at"}>
                <TimePicker id="ce-start-time" label="Start time" value={e.startTime} onChange={setStartTime} />
              </Field>
              <Field label={multi ? `Ends ${shortDay(e.endDate)} at` : "Ends at"}>
                <TimePicker id="ce-end-time" label="End time" value={e.endTime} onChange={setEndTime} />
              </Field>
            </div>
            <div role="group" aria-label="Length" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[13px] text-muted-foreground">Length</span>
              {LENGTHS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={len === n}
                  onClick={() => setLength(n)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[13px] tabular-nums transition-colors",
                    len === n ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                  )}
                >
                  {formatLength(n)}
                </button>
              ))}
            </div>
            {overnight && multi && <p className="-mt-2 text-xs text-muted-foreground">It ends the next day, {shortDay(e.endDate)}, because the end time is before the start.</p>}
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {!e.allDay && (
            <Field label="Time zone">
              <SelectMenu label="Time zone" value={e.timeZone} onChange={(timeZone) => set({ timeZone })} items={zones.length ? zones : [{ value: e.timeZone, label: e.timeZone }]} search="Search cities" className="h-10 w-full" />
            </Field>
          )}
          <Field label="Reminder">
            <SelectMenu label="Reminder" value={String(e.reminder)} onChange={(v) => set({ reminder: Number(v) })} items={REMINDERS} className="h-10 w-full" />
          </Field>
          <Field label="Repeats">
            <SelectMenu label="Repeats" value={e.repeat || "none"} onChange={(v) => set({ repeat: v === "none" ? "" : (v as Repeat) })} items={REPEATS} className="h-10 w-full" />
          </Field>
        </div>
        <Field id="ce-loc" label="Place" note="an address or a video call link">
          <Input id="ce-loc" value={e.location} onChange={(x) => set({ location: x.target.value })} placeholder="12 Mill Lane, Bristol" className="text-[15px]" />
        </Field>
        <Field id="ce-details" label="Details" note="optional">
          <Textarea id="ce-details" value={e.details} onChange={(x) => set({ details: x.target.value })} placeholder="What to bring, how to get in, a link to tickets." className="min-h-24 font-sans text-[15px] leading-relaxed" />
        </Field>
      </Card>

      <Card label="Your event">
        <h2 className="font-semibold">Preview</h2>
        {day && (
          <div className="flex items-start gap-4">
            <div className="w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-card text-center" aria-hidden="true">
              <span className="block bg-foreground py-0.5 text-xs font-semibold text-background">{day.toLocaleDateString(undefined, { weekday: "short" })}</span>
              <span className="block text-2xl font-semibold leading-tight tabular-nums">{day.getDate()}</span>
              <span className="block pb-1 text-xs text-muted-foreground">{day.toLocaleDateString(undefined, { month: "short" })}</span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <b className="text-lg font-semibold wrap-anywhere">{e.title.trim() || "Untitled event"}</b>
              <span className="text-sm text-muted-foreground">
                {day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </span>
              <span className="text-sm text-muted-foreground">{when}</span>
              {e.location.trim() && <span className="text-sm text-muted-foreground wrap-anywhere">{e.location}</span>}
              <span className="mt-1 text-xs text-muted-foreground">
                {e.reminder ? `Reminder ${REMINDERS.find((r) => r.value === String(e.reminder))?.label.toLowerCase()}` : "No reminder"}
                {e.repeat && ` · ${REPEATS.find((r) => r.value === e.repeat)?.label.toLowerCase()}`}
              </span>
            </div>
          </div>
        )}
        {check && !check.ok && <Note tone="warn">{check.error}</Note>}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" disabled={!ok} onClick={save}>
            <Download aria-hidden="true" />
            Download .ics file
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">The .ics file opens in Apple Calendar, Google Calendar, Outlook and most other calendars. Attach it to an email, or put it on your website.</p>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Add-to-calendar links</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">For a website, an email or a post. People tap one and the event opens in that calendar, ready to save.</p>
          <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
            {(
              [
                ["Google Calendar", g],
                ["Outlook.com", o],
              ] as const
            ).map(([name, link]) => (
              <li key={name} className="flex items-center gap-3 border-t border-border px-3 py-2.5 first:border-t-0">
                <span className="min-w-0 flex-1 text-sm font-medium">{name}</span>
                {link ? <CopyButton text={link} label={`Copy the ${name} link`} /> : <span className="text-xs text-muted-foreground">Fill in the date first</span>}
              </li>
            ))}
          </ul>
          {e.repeat && <p className="text-xs text-muted-foreground">Outlook.com links can&apos;t repeat. The .ics file and Google Calendar link do.</p>}
        </div>
        {ics && (
          <details className="group rounded-xl border border-border">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">Show the file&apos;s text</summary>
            <pre className="max-h-64 overflow-auto border-t border-border bg-surface p-3 font-mono text-[12px] leading-relaxed whitespace-pre-wrap wrap-anywhere">{ics}</pre>
          </details>
        )}
      </Card>
    </div>
  );
}
