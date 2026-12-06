"use client";

import { ArrowRight, Check, Download, Shuffle, Upload } from "lucide-react";
import { useEffect, useId, useState, type DragEvent, type ReactNode } from "react";
import { downloadBlob } from "@/lib/image/process";
import { MAX_FILE_BYTES, checkUiFile, exampleStartFile, randomTheme, readStartFile, type UiFileReport } from "@/lib/ui-theme/builder";
import { uiCss } from "@/lib/ui-theme/css";
import { DEFAULT_THEME, STARTER_THEMES } from "@/lib/ui-theme/library";
import { UI_RELEASE } from "@/lib/ui-theme/versions";
import { LOOKS, fontLabel, type UiSettings } from "@/lib/ui-theme/settings";
import { cn } from "@/lib/utils";
import type { Builder } from "./useBuilder";

export type StartTab = "template" | "pick" | "update";
type UiReport = Exclude<UiFileReport, { error: string }>;

const TABS: [StartTab, string, string][] = [
  ["template", "Use my Bootstrap template", "Read its colours, font and corners"],
  ["pick", "Pick a theme", "Start from a ready-made one"],
  ["update", "Update my ui.css", "Bring an older file up to date"],
];

/** A box to drop a file on, or to click. The file is read in the browser and never uploaded. */
function DropZone({ title, text, accept, label, onFile }: { title: string; text: string; accept: string; label: string; onFile: (f: File) => void }) {
  const id = useId();
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFile(f);
  };
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn("flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-6 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-ring", over ? "border-primary bg-primary/10" : "border-border bg-surface hover:border-primary/50")}
    >
      <span className="mb-1 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Upload className="size-5" aria-hidden="true" />
      </span>
      <b className="text-[15px] font-semibold">{title}</b>
      <span className="max-w-md text-[13.5px] text-muted-foreground">{text}</span>
      <span className="mt-1 text-[13px] text-muted-foreground">
        or <u>choose a file</u>
      </span>
      <input
        id={id}
        type="file"
        hidden
        accept={accept}
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

const linkBtn = "text-[13px] text-primary underline underline-offset-2";

function Facts({ items }: { items: ReactNode[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((x, i) => (
        <span key={i} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[13px]">
          {x}
        </span>
      ))}
    </div>
  );
}

async function readText(file: File): Promise<string | { error: string }> {
  if (file.size > MAX_FILE_BYTES) return { error: "That file is too big to be a theme file." };
  return file.text();
}

/** The little thumbnail of a starter theme: its brand colour in light and dark. */
function Thumb({ s }: { s: UiSettings }) {
  const bars = (ink: string) => (
    <div className="flex flex-col gap-1.5 p-3">
      <i className="block h-2 w-3/5 rounded-full" style={{ background: s.colors.primary }} />
      <i className="block h-1.5 w-full rounded-full" style={{ background: ink }} />
      <i className="block h-1.5 w-2/5 rounded-full" style={{ background: s.colors.secondary }} />
    </div>
  );
  return (
    <div className="grid h-[72px] grid-cols-2 overflow-hidden rounded-lg ring-1 ring-inset ring-white/10" aria-hidden="true">
      <div style={{ background: "#fff" }}>{bars("#71717a")}</div>
      <div style={{ background: "#16161d" }}>{bars("#a1a1aa")}</div>
    </div>
  );
}

/** Step 1. Three ways in: read a Bootstrap template, pick a ready-made theme, or bring an older ui.css up to date. */
export function StartCard({ b, onGo, onState }: { b: Builder; onGo: (n: number) => void; onState: (s: { ready: boolean; updateOnly: boolean }) => void }) {
  const [tab, setTab] = useState<StartTab>("template");
  const [tpl, setTpl] = useState<{ name: string; settings: UiSettings } | null>(null);
  const [upd, setUpd] = useState<UiReport | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    onState({ ready: tab === "pick" || (tab === "template" && !!tpl), updateOnly: tab === "update" && !!upd });
  }, [tab, tpl, upd, onState]);

  const changeTab = (t: StartTab) => {
    setTab(t);
    setErr("");
  };

  const readTemplate = (name: string, text: string) => {
    // A Bootstrap template first; any other CSS still gives its brand colour and corners.
    const r = readStartFile("template", name, text, b.settings);
    const r2 = "error" in r ? readStartFile("own", name, text, b.settings) : r;
    if ("error" in r2) return setErr("error" in r ? r.error : r2.error);
    setErr("");
    b.replace(r2.settings);
    setTpl({ name, settings: r2.settings });
  };
  const readUpdate = (name: string, text: string) => {
    const r = checkUiFile(name, text, b.settings);
    if ("error" in r) return setErr(r.error);
    setErr("");
    setUpd(r);
  };
  const onTemplateFile = async (f: File) => {
    const t = await readText(f);
    if (typeof t !== "string") return setErr(t.error);
    readTemplate(f.name, t);
  };
  const onUpdateFile = async (f: File) => {
    const t = await readText(f);
    if (typeof t !== "string") return setErr(t.error);
    readUpdate(f.name, t);
  };

  const template = tpl ? (
    <div className="flex flex-col gap-3 rounded-2xl border border-success/30 bg-success/10 p-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <Check className="size-4 text-success" aria-hidden="true" /> Read {tpl.name}
      </p>
      <Facts
        items={[
          <>
            <i className="size-3.5 rounded-full ring-1 ring-black/15" style={{ background: tpl.settings.colors.primary }} aria-hidden="true" />
            Primary {tpl.settings.colors.primary}
          </>,
          <>Font: {fontLabel(tpl.settings)}</>,
          <>{tpl.settings.radius}px corners</>,
        ]}
      />
      <p className="text-[13px] text-muted-foreground">These carry over to your theme, so it matches your template from the start. You can change any of them in the next steps.</p>
      <div>
        <button type="button" className={linkBtn} onClick={() => setTpl(null)}>
          Choose another file
        </button>
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <DropZone title="Drop your template's CSS file here" text="Its main file, like assets/css/styles.css. It's read in your browser and never uploaded." accept=".css,text/css" label="Choose a CSS file" onFile={onTemplateFile} />
      <p className="text-[13px] text-muted-foreground">
        No file to hand?{" "}
        <button
          type="button"
          className={linkBtn}
          onClick={() => {
            const f = exampleStartFile("template");
            readTemplate(f.name, f.text);
          }}
        >
          Try an example template
        </button>
      </p>
    </div>
  );

  const pick = (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Starter themes" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[DEFAULT_THEME, ...STARTER_THEMES].map((t) => {
          const on = b.settings.colors.primary === t.settings.colors.primary && b.settings.look === t.settings.look && b.settings.font === t.settings.font;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => b.replace(t.settings)}
              className={cn("flex flex-col gap-1 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "border-primary bg-primary/10 shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-surface hover:border-primary/45")}
            >
              <Thumb s={t.settings} />
              <b className="mt-1.5 text-[15px] font-semibold">{t.id === "default" ? "Default" : t.label.split(" · ")[0]}</b>
              <span className="text-[13px] text-muted-foreground">
                {fontLabel(t.settings)} · {LOOKS[t.settings.look].label}
              </span>
            </button>
          );
        })}
      </div>
      <div>
        <button type="button" onClick={() => b.replace(randomTheme(b.settings))} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium hover:bg-muted">
          <Shuffle className="size-4" aria-hidden="true" /> Surprise me
        </button>
      </div>
    </div>
  );

  const update = upd ? (
    upd.kind === "studio" ? (
      <div className="flex flex-col gap-3 rounded-2xl border border-success/30 bg-success/10 p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <Check className="size-4 text-success" aria-hidden="true" /> Opened {upd.name} from Theme Studio
        </p>
        <p className="text-[13px] text-muted-foreground">There is nothing to update in this file. Adjust it here to make a ui.css.</p>
        <UpdateActions upd={upd} b={b} onGo={onGo} onAgain={() => setUpd(null)} download={false} />
      </div>
    ) : upd.current ? (
      <div className="flex flex-col gap-3 rounded-2xl border border-success/30 bg-success/10 p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <Check className="size-4 text-success" aria-hidden="true" /> {upd.name} is up to date (ui.css {upd.version})
        </p>
        <p className="text-[13px] text-muted-foreground">Nothing to download. Your file already has everything in version {UI_RELEASE}.</p>
        <UpdateActions upd={upd} b={b} onGo={onGo} onAgain={() => setUpd(null)} download={false} />
      </div>
    ) : (
      <div className="flex flex-col gap-4 rounded-2xl border border-primary/40 bg-primary/10 p-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
            <ArrowRight className="size-3 -rotate-90" aria-hidden="true" />
          </span>
          {upd.name} is ui.css {upd.version}. Version {UI_RELEASE} is out.
        </p>
        <div>
          <p className="mb-1.5 text-[13px] text-muted-foreground">What you get</p>
          <ul className="flex flex-col gap-1 text-[13.5px]">
            {upd.adds.map((a) => (
              <li key={a.version}>
                <b className="font-medium">{a.version}</b> · {a.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[13px] text-muted-foreground">It&apos;s made from the settings inside your file, so it looks the same. Replace your old file with it. That&apos;s all: your components and pages don&apos;t change.</p>
        <UpdateActions upd={upd} b={b} onGo={onGo} onAgain={() => setUpd(null)} download />
      </div>
    )
  ) : (
    <div className="flex flex-col gap-3">
      <DropZone title="Drop the ui.css you made before" text="We check its version and bring it up to date. Your colours, font and corners stay the same." accept=".css,.json,text/css,application/json" label="Open a ui.css or purpletab-theme.json" onFile={onUpdateFile} />
      <p className="text-[13px] text-muted-foreground">
        No file to hand? Try{" "}
        <button type="button" className={linkBtn} onClick={() => ((f) => readUpdate(f.name, f.text))(exampleStartFile("old"))}>
          an older file
        </button>{" "}
        or{" "}
        <button type="button" className={linkBtn} onClick={() => ((f) => readUpdate(f.name, f.text))(exampleStartFile("new"))}>
          an up-to-date one
        </button>
        .
      </p>
    </div>
  );

  return (
    <section aria-label="Start" className="mx-auto flex min-h-[540px] w-full max-w-[1180px] flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:px-9 sm:py-8">
      <div>
        <h2 className="text-[26px] font-semibold tracking-tight">How do you want to start?</h2>
        <p className="mt-1.5 text-[15.5px] text-muted-foreground">Choose one. You can change everything later.</p>
      </div>
      <div role="group" aria-label="Start from" className="grid gap-1 rounded-2xl border border-border p-1 sm:grid-cols-3">
        {TABS.map(([id, title, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => changeTab(id)}
            className={cn("flex flex-col gap-0.5 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === id ? "border-border bg-muted text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            <b className="text-[15px] font-semibold">{title}</b>
            <span className="text-[13px] opacity-80">{text}</span>
          </button>
        ))}
      </div>
      {err && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13.5px]">
          {err}
        </p>
      )}
      {tab === "template" ? template : tab === "pick" ? pick : update}
    </section>
  );
}

/** Download the new file, or carry on to change the theme. */
function UpdateActions({ upd, b, onGo, onAgain, download }: { upd: UiReport; b: Builder; onGo: (n: number) => void; onAgain: () => void; download: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {download && (
        <div>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([uiCss(upd.settings)], { type: "text/css" }), "ui.css")}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Download className="size-4" aria-hidden="true" /> Download updated ui.css
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <span className="text-[13px] text-muted-foreground">Want to change your colours, font or corners too?</span>
        <button
          type="button"
          onClick={() => {
            b.replace(upd.settings, false);
            onGo(1);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] font-medium hover:bg-muted"
        >
          Adjust my theme <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
        <button type="button" className={linkBtn} onClick={onAgain}>
          Choose another file
        </button>
      </div>
    </div>
  );
}
