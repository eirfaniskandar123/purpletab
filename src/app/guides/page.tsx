import { ArrowRight, BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ToolTile } from "@/components/site/ToolTile";
import { getGuide, GUIDE_GROUPS, GUIDE_LIST, GUIDES_HREF, GUIDES_LINE, guideHref } from "@/guides/list";
import { ogImage } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getTool } from "@/tools/registry";

const title = "Guides for PDFs, photos, videos and Excel files";
const description = "Step-by-step guides with measured results: get a file under an upload limit, move a PDF table to Excel, print a wide sheet and remove private details.";
const image = ogImage("guides", `Guides · ${SITE_NAME}`);

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: GUIDES_HREF },
  openGraph: { title, description, url: GUIDES_HREF, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};

function Tools({ slugs }: { slugs: string[] }) {
  return (
    <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      {slugs.map((s) => {
        const t = getTool(s)!;
        return (
          <span key={s} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <t.icon className="size-3.5" aria-hidden="true" />
            {t.name}
          </span>
        );
      })}
    </span>
  );
}

export default function Page() {
  const first = GUIDE_LIST[0];
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-col gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground">
            Guides
          </span>
        </nav>
        <div className="motion-enter flex flex-wrap items-center gap-4">
          <ToolTile icon={BookOpen} size="lg" />
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Guides</h1>
            <p className="max-w-prose text-muted-foreground">{GUIDES_LINE}</p>
          </div>
        </div>
        <Link href={guideHref(first)} className="grid overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-input md:grid-cols-2">
          <span className="flex flex-col justify-center gap-2.5 p-6 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight">{first.title}</h2>
            <span className="text-muted-foreground">Most files that are too big are scans. Find out which level to use, and see what it does to small print.</span>
            <Tools slugs={first.tools} />
            <span className="mt-2 inline-flex items-center gap-1.5 font-medium">
              Read the guide <ArrowRight className="size-4" aria-hidden="true" />
            </span>
          </span>
          <span className="flex flex-col justify-center gap-4 bg-muted p-6 sm:p-8">
            {[
              ["Ten-page scan", "12.0 MB", 100],
              ["After Compress PDF, Balanced", "1.5 MB", 12.4],
            ].map(([name, size, width], i) => (
              <span key={name} className="flex flex-col gap-1.5 text-sm">
                <span className="flex justify-between gap-3">
                  {name} <b className="font-semibold tabular-nums">{size}</b>
                </span>
                <span aria-hidden="true" className={`h-6 rounded-r ${i ? "bg-foreground" : "bg-zinc-400 dark:bg-zinc-600"}`} style={{ width: `${width}%` }} />
              </span>
            ))}
          </span>
        </Link>
      </div>
      {GUIDE_GROUPS.map((group, i) => (
        <section key={group.title} aria-labelledby={`guides-${i}`} className="grid items-start gap-x-8 gap-y-3 md:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <h2 id={`guides-${i}`} className="text-xl font-semibold tracking-tight">
              {group.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{group.line}</p>
          </div>
          <ul className="overflow-hidden rounded-2xl border border-border bg-card">
            {group.slugs
              .filter((s) => s !== first.slug)
              .map((s) => getGuide(s)!)
              .map((g) => (
                <li key={g.slug} className="border-t border-border first:border-t-0">
                  <Link href={guideHref(g)} className="flex items-center gap-5 px-5 py-4.5 hover:bg-muted">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <h3 className="text-[17px] font-semibold tracking-tight">{g.title}</h3>
                      <span className="text-sm text-muted-foreground">{g.line}</span>
                      <Tools slugs={g.tools} />
                    </span>
                    <ArrowRight className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <section aria-labelledby="numbers" className="grid items-start gap-x-8 gap-y-3 border-t border-border pt-8 md:grid-cols-[220px_minmax(0,1fr)]">
        <h2 id="numbers" className="text-xl font-semibold tracking-tight">
          Where the numbers come from
        </h2>
        <p className="max-w-prose text-muted-foreground">Every size in a guide comes from running the tool on a test file. The end of each guide says which file it was, so you know how close it is to yours.</p>
      </section>
    </div>
  );
}
