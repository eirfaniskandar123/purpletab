import Link from "next/link";
import type { ReactNode } from "react";
import { ToolCard } from "@/components/home/ToolCard";
import { ToolTile } from "@/components/site/ToolTile";
import { Badge } from "@/components/ui/badge";
import { SITE_URL } from "@/lib/site";
import { CATEGORIES, getTool, toolsIn, type ToolDef } from "@/tools/registry";
import { GuideLinks } from "@/components/guides/GuideLinks";
import { SectionLayout } from "@/components/site/SectionLayout";
import { hasPage, sectionOfHref } from "@/tools/sections";
import { RecentTracker } from "./RecentTracker";
import { ToolGuide } from "./ToolGuide";

function jsonLd(tool: ToolDef) {
  const graph: object[] = [
    {
      "@type": "WebApplication",
      name: tool.name,
      description: tool.description ?? tool.short,
      url: `${SITE_URL}/${tool.slug}`,
      applicationCategory:
        tool.category === "code"
          ? "DeveloperApplication"
          : "MultimediaApplication",
      operatingSystem: "Any (web browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ];
  if (tool.howTo?.length) {
    graph.push({
      "@type": "HowTo",
      name: `How to use ${tool.name}`,
      step: tool.howTo.map((text, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        text,
      })),
    });
  }
  if (tool.faq?.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: tool.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");
}

/** How-to steps, the About text, the longer guide (when there is one) and the FAQ for a tool. Also used under Icon Refactor, which has its own layout. */
export function ToolInfo({ slug }: { slug: string }) {
  const tool = getTool(slug)!;
  return (
    <>
      {(tool.howTo?.length || tool.details?.length) && (
        <div className="reveal grid gap-8 pt-4 lg:grid-cols-[1fr_1.4fr]">
          {tool.howTo && (
            <section
              aria-labelledby="how-heading"
              className="flex flex-col gap-4"
            >
              <h2 id="how-heading" className="text-xl font-semibold">
                How to use {tool.name}
              </h2>
              <ol className="flex flex-col gap-3">
                {tool.howTo.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent font-mono text-xs text-accent-foreground">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 text-sm leading-relaxed text-muted-foreground">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {tool.details && (
            <section
              aria-labelledby="about-heading"
              className="flex flex-col gap-3"
            >
              <h2 id="about-heading" className="text-xl font-semibold">
                About {tool.name}
              </h2>
              {tool.details.map((p) => (
                <p
                  key={p.slice(0, 32)}
                  className="max-w-prose text-sm leading-relaxed text-muted-foreground"
                >
                  {p}
                </p>
              ))}
            </section>
          )}
        </div>
      )}
      <ToolGuide slug={slug} />
      {tool.faq && (
        <section
          aria-labelledby="faq-heading"
          className="reveal flex flex-col gap-3"
        >
          <h2 id="faq-heading" className="text-xl font-semibold">
            Questions
          </h2>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {tool.faq.map((f) => (
              <details
                key={f.q}
                className="group rounded-xl border border-border bg-card px-4 py-3 transition-colors duration-200 open:border-primary/40 hover:border-muted-foreground/40"
              >
                <summary className="cursor-pointer list-none text-sm font-medium marker:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {f.q}
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground transition-transform duration-300 ease-smooth group-open:rotate-45"
                    >
                      +
                    </span>
                  </span>
                </summary>
                <p className="pt-2 text-sm leading-relaxed text-muted-foreground">
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(tool) }}
      />
    </>
  );
}

/** Shared layout for every tool page: breadcrumb, heading, the tool itself, then how-to, About, FAQ and related tools. */
export function ToolPage({
  slug,
  children,
  wide,
  compact,
}: {
  slug: string;
  children: ReactNode;
  wide?: boolean;
  /** No breadcrumb or big heading: the tool brings its own title (Theme Builder). */ compact?: boolean;
}) {
  const tool = getTool(slug)!;
  const cat = CATEGORIES.find((c) => c.id === tool.category)!;
  const related = (tool.next ?? [])
    .map(getTool)
    .filter((t): t is ToolDef => !!t && t.status === "live");
  const more = related.length
    ? related
    : toolsIn(tool.category)
        .filter((t) => t.slug !== slug && t.status === "live")
        .slice(0, 3);

  const section = sectionOfHref(`/${slug}`);
  // Tools in a section get its sidebar. Bootstrap+ tools keep their own wide layouts for now.
  const docs = !compact && !!section && section.id !== "bootstrap";
  const page = (
    <div className="relative">
      <div aria-hidden="true" className="glow-top opacity-60" />
      <div
        className={`relative mx-auto flex flex-col gap-8 px-4 pb-16 pt-8 sm:px-6 ${docs ? "max-w-5xl" : wide ? "max-w-7xl" : "max-w-6xl"}`}
      >
        {!compact && (
          <>
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            >
              <Link href="/" className="hover:text-foreground">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              {section && hasPage(section) ? (
                <Link href={section.href} className="hover:text-foreground">
                  {section.title}
                </Link>
              ) : (
                <span>{section?.title ?? cat.label}</span>
              )}
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-foreground">
                {tool.name}
              </span>
            </nav>

            <div className="motion-enter flex flex-wrap items-center gap-4">
              <ToolTile icon={tool.icon} size="lg" />
              <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-1">
                <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {tool.name}
                  {tool.badge === "new" && <Badge variant="new">New</Badge>}
                </h1>
                <p className="text-muted-foreground">
                  {tool.description ?? tool.short}
                </p>
              </div>
            </div>
          </>
        )}

        {children}

        <GuideLinks slug={slug} />
        <ToolInfo slug={slug} />

        {more.length > 0 && (
          <section
            aria-labelledby="more-heading"
            className="reveal flex flex-col gap-4 pt-4"
          >
            <h2 id="more-heading" className="text-xl font-semibold">
              Related tools
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((t) => (
                <li key={t.slug}>
                  <ToolCard tool={t} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <RecentTracker slug={slug} />
    </div>
  );
  return docs ? (
    <SectionLayout section={section.id} current={`/${slug}`}>
      {page}
    </SectionLayout>
  ) : (
    page
  );
}
