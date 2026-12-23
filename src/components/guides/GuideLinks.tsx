import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { guideHref, guidesFor } from "@/guides/list";

/** On a tool page: the guides that use this tool. */
export function GuideLinks({ slug }: { slug: string }) {
  const guides = guidesFor(slug);
  if (!guides.length) return null;
  return (
    <nav aria-label="Guides with this tool" className="flex flex-col gap-2">
      {guides.map((g) => (
        <Link key={g.slug} href={guideHref(g)} className="flex items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-input">
          <BookOpen className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <b className="block font-semibold">{g.title}</b>
            <span className="text-sm text-muted-foreground">{g.line}</span>
          </span>
          <ArrowRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}
