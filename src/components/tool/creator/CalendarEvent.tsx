"use client";

import { Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { DatePicker, formatTime, fromIso, TimePicker, toIso, uses12h } from "@/components/ui/date-picker";
import { Input, Textarea } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { downloadBlob } from "@/lib/image/process";
import { type CalendarEvent as Ev, checkEvent, googleLink, icsName, makeIcs, outlookLink, type Repeat } from "@/lib/links/calendar";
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

const addMinutes = (time: string, n: number) => {
  const [h, m] = time.split(":").map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + n);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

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
  const [zones, setZones] = useState<{ value: string; label: string; meta: string }[]>([]);

  // Start on the next whole hour today, in this device's time zone. Done after loading, so the page matches the server's.
  useEffect(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
    const start = `${String(next.getHours()).padStart(2, "0")}:00`;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    setE((x) => ({ ...x, startDate: toIso(next), endDate: toIso(next), startTime: start, endTime: addMinutes(start, 60), timeZone: tz }));
    setH12(uses12h());
    const all = (Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [tz];
    setZones([...new Set([tz, "UTC", ...all])].map((z) => ({ value: z, label: z.replace(/_/g, " "), meta: offsetLabel(z) })));
  }, []);

  const set = (p: Partial<Ev>) => setE((x) => ({ ...x, ...p }));
  const setStartDate = (startDate: string) => set({ startDate, endDate: !e.endDate || e.endDate < startDate ? startDate : e.endDate });
  const setStartTime = (startTime: string) => {
    const keep = e.endDate === e.startDate && e.endTime <= startTime;
    set({ startTime, endTime: keep ? addMinutes(startTime, 60) : e.endTime });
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
  const multi = e.endDate && e.endDate !== e.startDate;
  const endDay = fromIso(e.endDate);
  const when = e.allDay
    ? multi && endDay
      ? `All day, to ${endDay.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`
      : "All day"
    : `${formatTime(e.startTime, h12)} to ${multi && endDay ? `${endDay.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ` : ""}${formatTime(e.endTime, h12)} · ${zoneName} time`;

  return (
    <div className={SPLIT}>
      <Card label="Event">
        <Field id="ce-title" label="Event name">
          <Input id="ce-title" value={e.title} onChange={(x) => set({ title: x.target.value })} placeholder="Open studio evening" className="text-[15px]" />
        </Field>
        <Toggle id="ce-allday" label="All day" checked={e.allDay} onChange={(allDay) => set({ allDay })} />
        <Field label="Starts">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]">
            <DatePicker id="ce-start" label="Start date" value={e.startDate} onChange={setStartDate} />
            {!e.allDay && <TimePicker id="ce-start-time" label="Start time" value={e.startTime} onChange={setStartTime} />}
          </div>
        </Field>
        <Field label="Ends">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)]">
            <DatePicker id="ce-end" label="End date" value={e.endDate} onChange={(endDate) => set({ endDate })} />
            {!e.allDay && <TimePicker id="ce-end-time" label="End time" value={e.endTime} onChange={(endTime) => set({ endTime })} />}
          </div>
        </Field>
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
