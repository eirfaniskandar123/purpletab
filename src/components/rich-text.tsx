import Link from "next/link";
import type { ReactNode } from "react";

const MARKS = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

/** Turns [links](/address or https://…), **bold** and `code` in guide text into elements. Nothing else is read as markup. */
export function rich(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(MARKS)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const key = m.index;
    if (m[1] && m[2].startsWith("https:"))
      out.push(
        <a key={key} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-4">
          {m[1]}
        </a>,
      );
    else if (m[1])
      out.push(
        <Link key={key} href={m[2]} className="text-foreground underline underline-offset-4">
          {m[1]}
        </Link>,
      );
    else if (m[3])
      out.push(
        <b key={key} className="font-semibold text-foreground">
          {rich(m[3])}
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
