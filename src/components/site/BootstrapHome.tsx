import { Blocks, Copy, Smile, SwatchBook } from "lucide-react";
import Link from "next/link";
import { UI_COMPONENTS } from "@/lib/ui-theme/components";
import { RELEASES, UI_RELEASE } from "@/lib/ui-theme/versions";
import { SectionLayout } from "./SectionLayout";
import { Ad, H2 } from "./SectionPage";

const THEMES = ["Default", "Carbon and orange", "Oxblood and celadon", "Forest and clay"];

/** The Bootstrap+ home: a themed preview, three ways in, what the files add, setup and what's new. Draft. */
export function BootstrapHome() {
  const recent = RELEASES.slice(0, 3);
  return (
    <SectionLayout section="bootstrap" current="/bootstrap">
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex gap-2 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground">
            Bootstrap+
          </span>
        </nav>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Bootstrap+</h1>
        <p className="mt-2 text-lg text-muted-foreground">A theme, components and icons that work together on Bootstrap 5. Make your theme once, then copy parts that already match it.</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {UI_COMPONENTS.length} components · 1,500+ icons · ui.css {UI_RELEASE} · not affiliated with Bootstrap
        </p>

        <section className="mt-6 rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <b className="font-semibold">See it in a theme</b>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preview theme">
              {THEMES.map((t, i) => (
                <span key={t} aria-pressed={i === 0} className="rounded-full border border-border px-3 py-1 text-[13px] aria-pressed:border-foreground aria-pressed:bg-accent">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-[#dee2e6] bg-white p-4 text-[#1f2328]">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-lg">Orders</b>
              <span className="rounded-lg bg-[#0d6efd] px-3 py-1.5 text-[13px] font-semibold text-white">New order</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                ["Revenue", "RM 48,210"],
                ["Orders", "1,284"],
                ["Refunds", "23"],
              ].map(([a, b]) => (
                <div key={a} className="rounded-lg border border-[#dee2e6] px-3 py-2">
                  <small className="block text-xs text-[#59636e]">{a}</small>
                  <b className="text-lg">{b}</b>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">A placeholder preview. Switching themes, and a Change theme button, come later.</p>
        </section>

        <H2>Three ways in</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["Theme Builder", "/theme-builder", SwatchBook, "Pick colours, type, shape and motion in six steps. You get one ui.css file."],
              ["Components", "/components", Blocks, `${UI_COMPONENTS.length} parts, from buttons to a data table and charts. Copy each one as Blade or HTML.`],
              ["Icons", "/icons", Smile, "1,500+ icons in six weights. Copy one, or download only the ones a page uses."],
            ] as const
          ).map(([n, h, I, d]) => (
            <Link key={n} href={h} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-4 hover:border-muted-foreground">
              <I className="size-6" aria-hidden="true" />
              <b className="mt-1 text-[17px] font-semibold">{n}</b>
              <span className="flex-1 text-[13.5px] text-muted-foreground">{d}</span>
              <span className="text-sm font-semibold underline underline-offset-4">Open {n} →</span>
            </Link>
          ))}
        </div>

        <H2>What ui.css and ui.js add to Bootstrap</H2>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["ui.css", ["Your theme as --ui-* colours, type and corners", `${UI_COMPONENTS.length} components with a ui- class each`, "Colour shades, text sizes and md: utilities"]],
              ["ui.js", ["The Select menu and Colour field", "Data table search, filters and bulk actions", "Charts drawn from a plain table"]],
            ] as const
          ).map(([n, list]) => (
            <div key={n} className="rounded-2xl border border-border bg-card p-4">
              <b className="font-mono">{n}</b>
              <ul className="mt-2 list-disc pl-5 text-[14.5px] text-muted-foreground">
                {list.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <Ad />
        </div>

        <H2>Get started in three steps</H2>
        <ol className="flex flex-col gap-2">
          <li className="rounded-xl border border-border bg-card p-4">
            <b className="font-semibold">1. Make or pick a theme</b>
            <p className="text-[14.5px] text-muted-foreground">Use Theme Builder, or keep the default look.</p>
          </li>
          <li className="rounded-xl border border-border bg-card p-4">
            <b className="font-semibold">2. Add the two files</b>
            <div className="relative mt-2 rounded-lg border border-border bg-muted p-3 pr-24 font-mono text-[13px]">
              <code className="block">&lt;link rel=&quot;stylesheet&quot; href=&quot;css/ui.css&quot;&gt;</code>
              <code className="block">&lt;script src=&quot;js/ui.js&quot; defer&gt;&lt;/script&gt;</code>
              <span className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 font-sans text-xs">
                <Copy className="size-3.5" aria-hidden="true" /> Copy
              </span>
            </div>
          </li>
          <li className="rounded-xl border border-border bg-card p-4">
            <b className="font-semibold">3. Copy components</b>
            <p className="text-[14.5px] text-muted-foreground">Open any component and copy its Blade or HTML. It already matches your theme.</p>
          </li>
        </ol>

        <H2>What&apos;s new</H2>
        <div className="flex flex-col gap-2">
          {recent.map((r) => (
            <Link key={r.version} href="/components/whats-new" className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground">
              <code className="font-mono text-[13px] font-semibold">{r.version}</code>
              <span className="text-[14.5px]">{r.title}</span>
            </Link>
          ))}
        </div>
      </div>
    </SectionLayout>
  );
}
