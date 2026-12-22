"use client";

import { Fragment, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Input, Textarea } from "@/components/ui/input";
import { useHandoffText } from "@/lib/store/use-handoff";
import { asLiteral, compile, explain, type Match, REGEX_FLAGS, REGEX_PRESETS } from "@/lib/text/regex";
import { runRegex, type RunResult } from "@/lib/text/regex-run";
import { cn } from "@/lib/utils";
import { Card, CopyMain, Field, Note } from "../creator/parts";

const SAMPLE = "Write to ana@example.com or bo.lee+news@mail.example.org.\nNot an email: hello@ or @example.com\nOrders: orders@shop.example.co.uk";

const MARKS = ["bg-cta/25 text-foreground", "bg-sky-500/25 text-foreground"];

/** The test text with each match marked, in two colours so neighbours stay apart. */
function Highlight({ text, matches }: { text: string; matches: Match[] }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  matches.forEach((m, i) => {
    if (m.index < at) return;
    out.push(<Fragment key={`t${i}`}>{text.slice(at, m.index)}</Fragment>);
    out.push(
      m.text ? (
        <mark key={`m${i}`} className={cn("rounded-sm px-px", MARKS[i % 2])}>
          {m.text}
        </mark>
      ) : (
        <span key={`m${i}`} aria-hidden="true" className="mx-px inline-block h-[1.1em] w-0.5 translate-y-0.5 bg-cta" />
      ),
    );
    at = m.index + m.text.length;
  });
  out.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{out}</>;
}

export function RegexTester() {
  const [pattern, setPattern] = useState(REGEX_PRESETS[0].pattern);
  const [flags, setFlags] = useState("gi");
  const [text, setText] = useState(SAMPLE);
  useHandoffText(setText);
  const [replace, setReplace] = useState("<$&>");
  const [useReplace, setUseReplace] = useState(true);
  const [result, setResult] = useState<RunResult | null>(null);

  const ordered = REGEX_FLAGS.map((f) => f.flag).filter((f) => flags.includes(f)).join("");
  const compiled = useMemo(() => (pattern ? compile(pattern, ordered) : null), [pattern, ordered]);
  const error = compiled && "error" in compiled ? compiled.error : "";
  const job = useDeferredValue(useMemo(() => ({ pattern, flags: ordered, text, replace: useReplace ? replace : null }), [pattern, ordered, text, replace, useReplace]));

  useEffect(() => {
    if (!job.pattern || "error" in compile(job.pattern, job.flags)) return setResult(null);
    let live = true;
    void runRegex(job.pattern, job.flags, job.text, job.replace).then((r) => live && r && setResult(r));
    return () => {
      live = false;
    };
  }, [job]);

  const parts = useMemo(() => (pattern ? explain(pattern) : []), [pattern]);
  const ok = result?.ok ? result : null;
  const matches = ok?.matches ?? [];
  const toggle = (f: string) => setFlags((s) => (s.includes(f) ? s.replace(f, "") : s + f));
  const literal = pattern ? asLiteral(pattern, ordered) : "";

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card label="Regex">
        <Field
          id="rx-pattern"
          label="Pattern"
          hint={
            error ? (
              <span role="alert" className="text-destructive">
                {error}
              </span>
            ) : undefined
          }
        >
          <div className={cn("flex h-11 items-center rounded-lg border bg-background font-mono text-[14px] focus-within:ring-2 focus-within:ring-ring/40", error ? "border-destructive" : "border-input")}>
            <span className="pl-3 text-muted-foreground" aria-hidden="true">
              /
            </span>
            <input
              id="rx-pattern"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-invalid={!!error}
              className="h-full min-w-0 flex-1 bg-transparent px-1 outline-none"
            />
            <span className="pr-3 text-muted-foreground" aria-hidden="true">
              /<span className="text-cta">{ordered}</span>
            </span>
          </div>
        </Field>

        <Field label="Flags">
          <div role="group" aria-label="Flags" className="flex flex-wrap gap-1.5">
            {REGEX_FLAGS.map((f) => (
              <button
                key={f.flag}
                type="button"
                aria-pressed={flags.includes(f.flag)}
                onClick={() => toggle(f.flag)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[13px] transition-colors",
                  flags.includes(f.flag) ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                )}
              >
                <b className="font-mono">{f.flag}</b> {f.name}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Common patterns">
          <div role="group" aria-label="Common patterns" className="flex flex-wrap gap-1.5">
            {REGEX_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                aria-pressed={pattern === p.pattern}
                onClick={() => setPattern(p.pattern)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[13px] transition-colors",
                  pattern === p.pattern ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-muted-foreground hover:text-foreground",
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
        </Field>

        <Field id="rx-text" label="Test text" note={ok ? `${matches.length.toLocaleString()}${ok.more ? "+" : ""} ${matches.length === 1 ? "match" : "matches"}` : undefined}>
          <Textarea id="rx-text" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the text to search." className="min-h-32 text-[13px]" />
        </Field>

        <Field label="Matches in the text">
          <div aria-live="polite" className="min-h-16 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-surface px-3.5 py-3 font-mono text-[13px] leading-relaxed wrap-anywhere">
            {result && !result.ok ? (
              <span className="font-sans text-destructive">{result.error}</span>
            ) : ok && text ? (
              <Highlight text={text} matches={matches} />
            ) : (
              <span className="font-sans text-muted-foreground">{error ? "Fix the pattern to see matches." : "Matches show here."}</span>
            )}
          </div>
          {ok?.more && <p className="text-xs text-muted-foreground">Showing the first 1,000 matches.</p>}
        </Field>

        <Field
          id="rx-replace"
          label="Replace with"
          note="use $1, $2 or $<name> for groups, $& for the match"
          aside={
            <button type="button" className="text-[13px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => setUseReplace((v) => !v)}>
              {useReplace ? "Hide" : "Show"}
            </button>
          }
        >
          {useReplace && (
            <>
              <Input id="rx-replace" value={replace} onChange={(e) => setReplace(e.target.value)} spellCheck={false} autoComplete="off" className="font-mono text-[13px]" />
              <pre aria-label="Replaced text" className="min-h-12 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-surface px-3.5 py-3 font-mono text-[13px] leading-relaxed wrap-anywhere">
                {ok?.replaced ?? ""}
              </pre>
            </>
          )}
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <CopyMain text={error ? "" : literal} label="Copy as JavaScript" done="Copied the regex" />
          {useReplace && ok?.replaced != null && <CopyButton text={ok.replaced} label="Copy replaced text" />}
        </div>
      </Card>

      <aside className="flex min-w-0 flex-col gap-4">
        <Card label="What it means">
          <h2 className="font-semibold">What it means</h2>
          {parts.length ? (
            <ol className="flex flex-col gap-1.5 text-[13.5px]">
              {parts.map(([piece, meaning], i) => (
                <li key={i} className="flex items-baseline gap-2.5">
                  <code className="shrink-0 rounded bg-surface px-1.5 py-0.5 font-mono text-[12.5px] wrap-anywhere">{piece}</code>
                  <span className="text-muted-foreground">{meaning}</span>
                </li>
              ))}
              {parts.length >= 60 && <li className="text-xs text-muted-foreground">And more…</li>}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Type a pattern to read it piece by piece.</p>
          )}
        </Card>
        <Card label="Matches">
          <h2 className="font-semibold">Matches</h2>
          {matches.length ? (
            <ol className="flex max-h-[28rem] flex-col gap-2 overflow-auto text-[13px]">
              {matches.slice(0, 200).map((m, i) => (
                <li key={i} className="rounded-lg bg-surface px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <code className="font-mono wrap-anywhere">{m.text || <span className="text-muted-foreground">(empty)</span>}</code>
                    <span className="shrink-0 text-xs text-muted-foreground">at {m.index}</span>
                  </div>
                  {m.groups.length > 0 && (
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-xs">
                      {m.groups.map((g, j) => (
                        <Fragment key={j}>
                          <dt className="text-muted-foreground">{m.names[j + 1] ?? `$${j + 1}`}</dt>
                          <dd className="font-mono wrap-anywhere">{g ?? <span className="text-muted-foreground">not matched</span>}</dd>
                        </Fragment>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
              {matches.length > 200 && <li className="text-xs text-muted-foreground">And {(matches.length - 200).toLocaleString()} more.</li>}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No matches yet.</p>
          )}
          <Note>Uses your browser&rsquo;s JavaScript regex engine, so results match JavaScript, TypeScript and Node.js.</Note>
        </Card>
      </aside>
    </div>
  );
}
