import Link from "next/link";
import type { ReactNode } from "react";
import { GUIDES, type GuidePart } from "@/tools/guides";

const MARKS = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

/** Turns [links](/address), **bold** and `code` in guide text into elements. Nothing else is read as markup. */
export function rich(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(MARKS)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const key = m.index;
    if (m[1])
      out.push(
        <Link key={key} href={m[2]} className="text-foreground underline underline-offset-4">
          {m[1]}
        </Link>,
      );
    else if (m[3])
      out.push(
        <b key={key} className="font-semibold text-foreground">
          {m[3]}
        </b>,
      );
    else
      out.push(
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.92em] text-foreground">
          {m[4]}
        </code>,
      );
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

function Part({ part }: { part: GuidePart }) {
  const { h, p, table, list, code, after } = part;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-xl font-semibold">{h}</h2>
      {p?.map((t) => (
        <p key={t} className="max-w-prose text-sm leading-relaxed text-muted-foreground">
          {rich(t)}
        </p>
      ))}
      {table && (
        <div className="max-w-3xl overflow-x-auto rounded-xl border border-border bg-card" role="region" aria-label={h} tabIndex={0}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                {table.head.map((c) => (
                  <th key={c} scope="col" className="px-4 py-2.5 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r[0]} className="border-b border-border last:border-b-0">
                  {r.map((c, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className={`px-4 py-2.5 align-top font-medium ${table.mono ? "font-mono text-[13px]" : ""}`}>
                        {table.mono ? c : rich(c)}
                      </th>
                    ) : (
                      <td key={i} className="px-4 py-2.5 align-top tabular-nums text-muted-foreground">
                        {rich(c)}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list && (
        <ul className="flex max-w-prose list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
          {list.map((t) => (
            <li key={t}>{rich(t)}</li>
          ))}
        </ul>
      )}
      {code && (
        <pre className="max-w-3xl overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-[13px] leading-relaxed" role="region" aria-label={h} tabIndex={0}>
          <code>{code}</code>
        </pre>
      )}
      {after && <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{rich(after)}</p>}
    </section>
  );
}

/** The longer guide under a tool: measured results, worked examples and limits. Nothing when the tool has none. */
export function ToolGuide({ slug }: { slug: string }) {
  const parts = GUIDES[slug];
  return parts ? <GuideParts parts={parts} /> : null;
}

export function GuideParts({ parts }: { parts: GuidePart[] }) {
  return (
    <div className="flex flex-col gap-8">
      {parts.map((part) => (
        <Part key={part.h} part={part} />
      ))}
    </div>
  );
}
