import { ArrowRight, CalendarDays, FileCheck2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { GuideBody, rich } from "@/components/guides/GuideBody";
import { OnThisPage } from "@/components/guides/OnThisPage";
import { Button } from "@/components/ui/button";
import { ARTICLES } from "@/guides/articles";
import { getGuide, GUIDE_LIST, guideHref, GUIDES_HREF, longDate } from "@/guides/list";
import { ogImage } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getTool } from "@/tools/registry";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => GUIDE_LIST.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = getGuide((await params).slug)!;
  const image = ogImage(`guide-${g.slug}`, `${g.title} · ${SITE_NAME}`);
  return {
    title: g.title,
    description: g.line,
    alternates: { canonical: guideHref(g) },
    openGraph: { type: "article", title: g.title, description: g.line, url: guideHref(g), modifiedTime: g.updated, images: [image] },
    twitter: { card: "summary_large_image", title: g.title, description: g.line, images: [image.url] },
  };
}

export default async function Page({ params }: Props) {
  const g = getGuide((await params).slug)!;
  const a = ARTICLES[g.slug];
  const parts = [...a.parts.map(({ id, h }) => ({ id, h })), { id: "tested", h: "How this was tested" }];
  const site = { "@type": "Organization", name: SITE_NAME, url: SITE_URL };
  const url = `${SITE_URL}${guideHref(g)}`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", headline: g.title, description: g.line, url, mainEntityOfPage: url, image: `${SITE_URL}/og/guide-${g.slug}.png`, datePublished: g.updated, dateModified: g.updated, author: site, publisher: site },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}${GUIDES_HREF}` },
          { "@type": "ListItem", position: 3, name: g.title, item: url },
        ],
      },
    ],
  };
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={GUIDES_HREF} className="hover:text-foreground">
          Guides
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-foreground">
          {g.title}
        </span>
      </nav>
      <div className="mt-8 grid justify-between gap-14 lg:grid-cols-[minmax(0,760px)_220px]">
        <article className="flex min-w-0 flex-col gap-11">
          <header className="flex flex-col gap-3">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-[42px] sm:leading-[1.1]">{g.title}</h1>
            <p className="max-w-prose text-muted-foreground sm:text-lg">{g.line}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="size-4" aria-hidden="true" />
                Updated {longDate(g.updated)}
              </span>
              <a href="#tested" className="inline-flex items-center gap-2 underline underline-offset-4 hover:text-foreground">
                <FileCheck2 className="size-4" aria-hidden="true" />
                {g.tested}
              </a>
            </div>
          </header>
          <section aria-labelledby="short" className="-mt-3 flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="short" className="text-lg font-semibold">
              The short answer
            </h2>
            {a.short.map((t) => (
              <p key={t} className="max-w-prose leading-relaxed">
                {rich(t)}
              </p>
            ))}
            <Button asChild className="mt-1">
              <Link href={`/${a.button.tool}`}>
                {a.button.text} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </section>
          <GuideBody parts={a.parts} />
          <section aria-labelledby="tested" className="flex flex-col gap-3 border-t border-border pt-7">
            <h2 id="tested" className="scroll-mt-6 text-2xl font-semibold tracking-tight">
              How this was tested
            </h2>
            <p className="max-w-prose text-[15px] leading-relaxed text-muted-foreground">{a.tested}</p>
          </section>
          <section aria-labelledby="next" className="flex flex-col gap-4">
            <h2 id="next" className="text-2xl font-semibold tracking-tight">
              Read next
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {a.next.map((slug) => {
                const n = getGuide(slug)!;
                return (
                  <Link key={slug} href={guideHref(n)} className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-input">
                    <b className="block font-semibold">{n.title}</b>
                    <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{n.line}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </article>
        <aside className="sticky top-6 hidden flex-col gap-7 self-start lg:flex">
          <OnThisPage parts={parts} />
          <nav aria-label="Tools in this guide" className="flex flex-col">
            <p className="pb-2 text-sm font-semibold">Tools in this guide</p>
            {[...g.tools, ...(g.also ?? [])].map((slug) => {
              const t = getTool(slug)!;
              return (
                <Link key={slug} href={`/${slug}`} className="flex items-center gap-2 py-1 text-sm text-muted-foreground hover:text-foreground">
                  <t.icon className="size-4 shrink-0" aria-hidden="true" />
                  {t.name}
                </Link>
              );
            })}
          </nav>
        </aside>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    </div>
  );
}
