import { Blocks, Smile, SwatchBook } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { UI_COMPONENTS } from "@/lib/ui-theme/components";
import { RELEASES, UI_RELEASE } from "@/lib/ui-theme/versions";
import { Ad } from "./Ad";
import { SectionLayout } from "./SectionLayout";

const H2 = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 text-xl font-semibold tracking-tight">{children}</h2>;

const SETUP = `<link rel="stylesheet" href="css/ui.css">\n<script src="js/ui.js" defer></script>`;

const QUESTIONS = [
  ["Do I need ui.js?", "Only for parts that move or react, such as the Select menu, the Data table and charts. Each component page says if it needs ui.js."],
  ["Can I change the theme later?", "Yes. Make a new ui.css in Theme Builder and replace the old file. The components read their colours and corners from it, so their code stays the same."],
  ["Does it work without Laravel?", "Yes. Every component has an HTML version next to the Blade one. Pick HTML and paste it into any page that loads Bootstrap 5."],
  ["Is it made by the Bootstrap team?", "No. It's a separate project that builds on Bootstrap."],
] as const;

/** The Bootstrap+ home: a themed preview, three ways in, what the files add, setup and what's new. */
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
            <b className="font-semibold">The default look</b>
            <Link href="/theme-builder" className="text-sm underline underline-offset-4">
              Make your own in Theme Builder
            </Link>
          </div>
          <div className="rounded-xl border border-[#dee2e6] bg-white p-4 text-[#1f2328]">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-lg">Orders</b>
              <span className="rounded-lg bg-[#4f46e5] px-3 py-1.5 text-[13px] font-semibold text-white">New order</span>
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
          <p className="mt-2 text-[13px] text-muted-foreground">A page header, a button and three stat cards. Your theme changes the colours, type and corners of all of them at once.</p>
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

        <Ad />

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
              <CopyButton text={SETUP} label="Copy the two lines" className="absolute right-2 top-2 font-sans" />
            </div>
          </li>
          <li className="rounded-xl border border-border bg-card p-4">
            <b className="font-semibold">3. Copy components</b>
            <p className="text-[14.5px] text-muted-foreground">Open any component and copy its Blade or HTML. It already matches your theme.</p>
          </li>
        </ol>

        <H2>Is it for you?</H2>
        <div className="flex max-w-prose flex-col gap-3 text-[14.5px] leading-relaxed text-muted-foreground">
          <p>
            Bootstrap+ is for people who already use Bootstrap 5, above all in Laravel, and are tired of every admin page looking the same. Your markup stays plain
            Bootstrap. The two files add a layer on top, with class names that start with <code className="font-mono text-foreground">ui-</code>, so nothing of yours is overwritten.
          </p>
          <p>
            It isn&apos;t a new framework. There is nothing to install from npm and no build step. If you stop using it, take the two lines out and your pages are Bootstrap
            again.
          </p>
          <p>
            It&apos;s a poor fit if your project uses Tailwind, or an older Bootstrap. The components count on Bootstrap 5&apos;s grid, spacing and variables.
          </p>
        </div>

        <H2>Common questions</H2>
        <dl className="flex max-w-prose flex-col gap-4 text-[14.5px] leading-relaxed">
          {QUESTIONS.map(([q, a]) => (
            <div key={q}>
              <dt className="font-semibold">{q}</dt>
              <dd className="text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>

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
