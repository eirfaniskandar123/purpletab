"use client";

import { Clock, Pause, Play, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { DatePicker, TimePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { allZones, cityOf, formats, fromParts, localZone, offsetLabel, offsetMinutes, parseTimestamp, partsIn, type Unit } from "@/lib/text/time";
import { Card, CopyMain, Field } from "../creator/parts";

const KEY = "localtab.time-zones";
const DEFAULT_ZONES = ["UTC", "Europe/London", "America/New_York", "Asia/Tokyo"];
const LOCAL = "local";

const pad = (n: number) => String(n).padStart(2, "0");

function readZones(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (Array.isArray(v) && v.every((z) => typeof z === "string")) return v;
  } catch {}
  return DEFAULT_ZONES;
}

export function TimeConverter() {
  // The time and the zone are only known in the browser, so the page is built empty and filled in there.
  const [ready, setReady] = useState(false);
  const [ms, setMs] = useState(0);
  const [zoneSel, setZoneSel] = useState<string>(LOCAL);
  const [local, setLocal] = useState("UTC");
  const [draft, setDraft] = useState<string | null>(null);
  const [unit, setUnit] = useState<Unit>("seconds");
  const [ticking, setTicking] = useState(false);
  const [now, setNow] = useState(0);
  const [others, setOthers] = useState<string[]>(DEFAULT_ZONES);
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    setLocal(localZone());
    setOthers(readZones());
    setNames(allZones());
    setMs(Math.floor(Date.now() / 1000) * 1000);
    setNow(Date.now());
    setReady(true);
  }, []);
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (ticking) setMs(Math.floor(t / 1000) * 1000);
    }, 1000);
    return () => clearInterval(id);
  }, [ticking]);

  const saveOthers = (list: string[]) => {
    setOthers(list);
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {}
  };

  // The zone menus: offsets are worked out once an hour, which is plenty.
  const hour = Math.floor(ms / 3_600_000);
  const zoneItems = useMemo(
    () => names.map((z) => ({ value: z, label: cityOf(z), meta: `${z} · ${offsetLabel(offsetMinutes(hour * 3_600_000, z))}` })),
    [names, hour],
  );
  const mainItems = useMemo(() => [{ value: LOCAL, label: `Your time zone`, meta: local }, ...zoneItems], [zoneItems, local]);
  const addItems = useMemo(() => zoneItems.filter((z) => !others.includes(z.value)), [zoneItems, others]);

  if (!ready) return <div aria-busy="true" className="min-h-[36rem] rounded-2xl border border-border bg-card" />;

  const tz = zoneSel === LOCAL ? local : zoneSel;
  const p = partsIn(ms, tz);
  const date = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
  const time = `${pad(p.hour)}:${pad(p.minute)}`;
  const rows = formats(ms, tz, now);
  const seconds = String(Math.floor(ms / 1000));

  const setDate = (d: string) => {
    const [y, mo, da] = d.split("-").map(Number);
    if (y) setMs(fromParts({ ...p, year: y, month: mo, day: da }, tz));
    setTicking(false);
  };
  const setTime = (t: string) => {
    const [h, mi] = t.split(":").map(Number);
    setMs(fromParts({ ...p, hour: h, minute: mi }, tz));
    setTicking(false);
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card label="Convert">
        <div className="flex flex-col gap-4">
          <Field id="ts-in" label="Unix timestamp" note={draft !== null ? `read as ${unit}` : "seconds"} hint="Seconds, milliseconds, microseconds or nanoseconds: it tells them apart by length.">
            <Input
              id="ts-in"
              inputMode="numeric"
              spellCheck={false}
              autoComplete="off"
              value={draft ?? seconds}
              onChange={(e) => {
                setDraft(e.target.value);
                const r = parseTimestamp(e.target.value);
                if (r) {
                  setMs(r.ms);
                  setUnit(r.unit);
                  setTicking(false);
                }
              }}
              onBlur={() => setDraft(null)}
              aria-invalid={draft !== null && draft.trim() !== "" && !parseTimestamp(draft)}
              className="font-mono text-[15px]"
            />
          </Field>
          <Field label="Date and time" hint={`In ${zoneSel === LOCAL ? `your time zone, ${local}` : tz} (${offsetLabel(offsetMinutes(ms, tz))}).`}>
            <div className="flex flex-wrap gap-2">
              <DatePicker label="Date" value={date} onChange={setDate} className="w-full min-w-0 sm:w-60" />
              <TimePicker label="Time" value={time} onChange={setTime} step={1} className="w-auto" />
            </div>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectMenu label="Time zone" value={zoneSel} onChange={setZoneSel} items={mainItems} search="Search time zones" className="w-full sm:w-72" />
          <Button
            variant="outline"
            onClick={() => {
              setMs(Math.floor(Date.now() / 1000) * 1000);
              setDraft(null);
            }}
          >
            <Clock aria-hidden="true" />
            Now
          </Button>
          <Button variant="outline" aria-pressed={ticking} onClick={() => (setTicking((v) => !v), setDraft(null))}>
            {ticking ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {ticking ? "Stop" : "Keep ticking"}
          </Button>
        </div>
        <dl aria-label="Formats" className="flex flex-col rounded-xl border border-border">
          {rows.map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-border px-3.5 py-2 last:border-b-0">
              <dt className="w-full text-[13px] text-muted-foreground sm:w-36 sm:shrink-0">{k}</dt>
              <dd className="min-w-0 flex-1 font-mono text-[13.5px] wrap-anywhere">{v}</dd>
              <CopyButton text={v} label="Copy" />
            </div>
          ))}
        </dl>
        <div>
          <CopyMain text={seconds} label="Copy timestamp" done="Copied the timestamp" />
        </div>
      </Card>

      <Card label="In other time zones">
        <h2 className="font-semibold">In other time zones</h2>
        <ul className="flex flex-col divide-y divide-border">
          {others.map((z) => {
            const q = partsIn(ms, z);
            const day = new Date(ms).toLocaleDateString(undefined, { timeZone: z, weekday: "short", day: "numeric", month: "short" });
            return (
              <li key={z} className="flex items-center gap-3 py-2 first:pt-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{cityOf(z)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {day} · {offsetLabel(offsetMinutes(ms, z))}
                  </span>
                </span>
                <b className="font-mono text-lg tabular-nums">
                  {pad(q.hour)}:{pad(q.minute)}
                </b>
                <button
                  type="button"
                  aria-label={`Remove ${cityOf(z)}`}
                  onClick={() => saveOthers(others.filter((x) => x !== z))}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
          {!others.length && <li className="text-sm text-muted-foreground">Add a time zone to compare.</li>}
        </ul>
        <SelectMenu label="Add a time zone" value="" placeholder="Add a time zone" onChange={(z) => z && saveOthers([...others, z])} items={addItems} search="Search cities or zones" />
        <p className="text-xs leading-relaxed text-muted-foreground">The zones you add are remembered on this device.</p>
      </Card>
    </div>
  );
}
