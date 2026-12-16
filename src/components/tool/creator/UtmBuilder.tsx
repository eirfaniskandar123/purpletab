"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { buildUtm, type Space, UTM_KEYS, type UtmKey } from "@/lib/links/make";
import { Card, Chips, CopyMain, Field, LinkBox, Note, QrButton, SPLIT, Toggle } from "./parts";

const KEY = "localtab-utm-recent";
const SOURCES = ["newsletter", "instagram", "facebook", "tiktok", "youtube", "linkedin", "google"];
const MEDIUMS = ["email", "social", "paid", "qr", "referral", "sms"];

const FIELDS: { key: UtmKey; label: string; note: string; placeholder: string }[] = [
  { key: "source", label: "Source", note: "where you post it", placeholder: "newsletter" },
  { key: "medium", label: "Medium", note: "the kind of link", placeholder: "email" },
  { key: "campaign", label: "Campaign name", note: "", placeholder: "winter_sale" },
  { key: "term", label: "Term", note: "for paid search words", placeholder: "running shoes" },
  { key: "content", label: "Content", note: "to tell two links apart", placeholder: "top_button" },
];

function loadRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function UtmBuilder() {
  const [url, setUrl] = useState("");
  const [tags, setTags] = useState<Record<UtmKey, string>>({ source: "", medium: "", campaign: "", term: "", content: "" });
  const [space, setSpace] = useState<Space>("_");
  const [lower, setLower] = useState(true);
  const [more, setMore] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(loadRecent()), []);

  const r = buildUtm(url, tags, space, lower);
  const has = UTM_KEYS.some((k) => tags[k].trim());
  const link = r.ok && has ? r.link : "";
  const set = (k: UtmKey, v: string) => setTags((t) => ({ ...t, [k]: v }));

  // Remember a finished link a moment after typing stops.
  useEffect(() => {
    if (!link || !tags.source.trim()) return;
    const t = setTimeout(() => {
      const next = [link, ...loadRecent().filter((x) => x !== link && !link.startsWith(x))].slice(0, 10);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      setRecent(next);
    }, 1500);
    return () => clearTimeout(t);
  }, [link, tags.source]);

  const field = (f: (typeof FIELDS)[number], chips?: string[]) => (
    <Field key={f.key} id={`utm-${f.key}`} label={f.label} note={f.note}>
      <Input id={`utm-${f.key}`} value={tags[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} autoComplete="off" spellCheck={false} className="text-[15px]" />
      {chips && <Chips label={`Common ${f.label.toLowerCase()}s`} options={chips} value={tags[f.key]} onPick={(v) => set(f.key, v)} />}
    </Field>
  );

  return (
    <div className={SPLIT}>
      <Card label="Link and tags">
        <Field id="utm-url" label="Link" hint={url.trim() && !r.ok ? r.error : undefined}>
          <Input id="utm-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/page" inputMode="url" autoComplete="off" spellCheck={false} className="text-[15px]" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {field(FIELDS[0], SOURCES)}
          {field(FIELDS[1], MEDIUMS)}
        </div>
        {field(FIELDS[2])}
        {more ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {field(FIELDS[3])}
            {field(FIELDS[4])}
          </div>
        ) : (
          <button type="button" className="self-start text-sm font-medium underline underline-offset-4 hover:decoration-cta" onClick={() => setMore(true)}>
            Add term and content
          </button>
        )}
        <Field label="Spaces become">
          <Segmented
            label="Spaces become"
            value={space}
            options={[
              { value: "_", label: "Underscore _" },
              { value: "-", label: "Dash -" },
              { value: "%20", label: "%20" },
            ]}
            onChange={setSpace}
          />
        </Field>
        <Toggle id="utm-lower" label="Make everything lower case" hint="Stats tools count Email and email as two sources." checked={lower} onChange={setLower} />
      </Card>

      <Card label="Your link">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Your link</h2>
          {link && <span className="text-xs text-muted-foreground">{link.length} characters</span>}
        </div>
        <LinkBox id="utm-out" empty="Paste a link and add a source to build it.">
          {link && <Highlighted link={link} />}
        </LinkBox>
        {r.replaced.length > 0 && has && <Note tone="warn">Your link already had {r.replaced.map((k) => `utm_${k}`).join(", ")}. It&apos;s replaced with yours.</Note>}
        {link && !tags.source.trim() && <Note tone="warn">Add a source. Most stats tools ignore the tags without one.</Note>}
        <div className="flex flex-wrap gap-2">
          <CopyMain text={link} label="Copy link" />
          <QrButton text={link} />
        </div>
        {recent.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Recent links</h2>
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
                onClick={() => {
                  try {
                    localStorage.removeItem(KEY);
                  } catch {}
                  setRecent([]);
                }}
              >
                Clear
              </button>
            </div>
            <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
              {recent.map((l) => (
                <li key={l} className="flex items-start gap-2 border-t border-border px-3 py-2 first:border-t-0">
                  <code className="min-w-0 flex-1 font-mono text-[12.5px] text-muted-foreground wrap-anywhere">{l}</code>
                  <CopyButton text={l} label="Copy this link" />
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">Your last 10 links stay in this browser only.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

/** The link with tag names in grey and your words in bold. */
function Highlighted({ link }: { link: string }) {
  const parts = link.split(/([?&]utm_[a-z]+=)/);
  return (
    <>
      {parts.map((p, i) =>
        /^[?&]utm_/.test(p) ? (
          <span key={i} className="text-muted-foreground">
            {p}
          </span>
        ) : i > 0 ? (
          <b key={i} className="font-semibold">
            {p.split(/(?=[&#])/)[0]}
            <span className="font-normal">{p.slice(p.split(/(?=[&#])/)[0].length)}</span>
          </b>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}
