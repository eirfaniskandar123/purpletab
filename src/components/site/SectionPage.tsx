import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdSlot } from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/ads";
import { hasPage, inSentence, liveItemsOf, popularOf, type Section, SECTIONS, type SectionId, sectionById } from "@/tools/sections";
import { FileStart } from "./FileStart";
import { faqOf, GUIDE, RELATED } from "./section-text";
import { SectionLayout } from "./SectionLayout";

const DROP: Partial<Record<SectionId, string>> = {
  image: "Drop images here",
  pdf: "Drop PDFs here",
  design: "Drop an image or SVG here",
  data: "Drop a CSV or JSON file here",
  text: "Drop a text or JSON file here",
  file: "Drop any file here",
  media: "Drop a video or sound file here",
  creator: "Drop a photo or video here",
  research: "Drop a CSV or text file here",
};

/** An ad with the space above it. Nothing at all until the ad unit's ID is set, so there is never an empty box. */
export const Ad = () =>
  AD_SLOTS.export ? (
    <div className="mt-10">
      <AdSlot id="export" />
    </div>
  ) : null;

export const H2 = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 text-xl font-semibold tracking-tight">{children}</h2>;

export function Faq({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      {items.map(([q, a], i) => (
        <details key={q} open={i === 0} className="group rounded-xl border border-border bg-card px-4">
          <summary className="flex min-h-13 cursor-pointer list-none items-center font-medium [&::-webkit-details-marker]:hidden">{q}</summary>
          <p className="pb-4 text-[15px] text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  );
}

const sectionLink = (s: Section) => (hasPage(s) ? s.href : (liveItemsOf(s)[0]?.href ?? s.href));

/** One template for every section's page, beside its sidebar. */
export function SectionPage({ id }: { id: SectionId }) {
  const s = sectionById(id)!;
  const guide = GUIDE[id];
  const related = (id === "bootstrap" ? [] : RELATED[id]).map((r) => SECTIONS.find((x) => x.id === r)!).filter((r) => liveItemsOf(r).length);
  return (
    <SectionLayout section={id} current={s.href}>
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex gap-2 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground">
            {s.title}
          </span>
        </nav>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{s.title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{s.line}</p>
        <p className="mt-2 text-sm text-muted-foreground">{liveItemsOf(s).length} tools · free · runs in your browser</p>

        <FileStart section={id} className="mt-6" title={DROP[id] ?? "Drop files here"} note={`The ${inSentence(s)} that can open your file come first.`} />

        <H2>Most used</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {popularOf(s)
            .filter((p) => p.live)
            .map((p) => (
              <Link key={p.name} href={p.href} className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4 hover:border-muted-foreground">
                <span className="mb-2 grid size-11 place-items-center rounded-xl bg-muted">
                  <p.icon className="size-5" aria-hidden="true" />
                </span>
                <b className="font-semibold">{p.name}</b>
                <span className="text-[13.5px] text-muted-foreground">{p.short}</span>
              </Link>
            ))}
        </div>

        {s.groups.map((g) => (
          <section key={g.name}>
            <H2>
              {g.name} <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">{g.items.length}</span>
            </H2>
            <div className="grid gap-2 sm:grid-cols-2">
              {g.items.map((i) =>
                i.live ? (
                  <Link key={i.name} href={i.href} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground">
                    <i.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <span>
                      <b className="block font-medium">{i.name}</b>
                      <span className="text-[13px] text-muted-foreground">{i.short}</span>
                    </span>
                  </Link>
                ) : (
                  <span key={i.name} className="flex items-start gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-muted-foreground">
                    <i.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <span>
                      <b className="block font-medium">{i.name}</b>
                      <span className="text-[13px]">Coming soon</span>
                    </span>
                  </span>
                ),
              )}
            </div>
          </section>
        ))}

        <Ad />

        {guide && (
          <section>
            <H2>{guide.h}</H2>
            <p className="text-muted-foreground">{guide.p}</p>
            {guide.rows && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-[14.5px]">
                  <thead>
                    <tr className="text-left text-[13px] text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">{guide.formats ? "Format" : "Tool"}</th>
                      <th className="px-4 py-2.5 font-medium">Best for</th>
                      <th className="px-4 py-2.5 font-medium">Good to know</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guide.rows.map((r) => (
                      <tr key={r[0]} className="border-t border-border">
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold">{r[0]}</td>
                        <td className="px-4 py-2.5">{r[1]}</td>
                        <td className="px-4 py-2.5">{r[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <H2>Questions</H2>
        <Faq items={faqOf(id)} />

        {related.length > 0 && (
          <>
            <H2>Related sections</H2>
            <div className="grid gap-3 sm:grid-cols-2">
              {related.map((r) => (
                <Link key={r.id} href={sectionLink(r)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:border-muted-foreground">
                  <r.icon className="size-5.5" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-semibold">{r.title}</b>
                    <span className="text-[13px] text-muted-foreground">{r.line}</span>
                  </span>
                  <ArrowRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </SectionLayout>
  );
}
