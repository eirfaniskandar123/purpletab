import { ArrowRight, Blocks, History, LayoutGrid, ShieldCheck, Smile, Stamp, SwatchBook, Upload, UserX } from "lucide-react";
import Link from "next/link";
import { SearchField } from "@/components/site/SearchField";
import { Ad, Faq, H2 } from "@/components/site/SectionPage";
import { UI_COMPONENTS } from "@/lib/ui-theme/components";
import { LIVE_TOOLS } from "@/tools/registry";
import { hasPage, liveItemsOf, popularOf, SECTIONS } from "@/tools/sections";

const POPULAR = ["compress-image", "remove-background", "heic-to-jpg", "resize-image", "image-to-pdf", "color-palette"];

/** The homepage (draft): drop a file first, then popular tools, sections, Bootstrap+, privacy and questions. */
export default function Home() {
  const popular = POPULAR.map((slug) => LIVE_TOOLS.find((t) => t.slug === slug)!).filter(Boolean);
  const cards = SECTIONS.filter((s) => hasPage(s) && s.id !== "bootstrap");
  const small = SECTIONS.filter((s) => liveItemsOf(s).length > 0 && !hasPage(s));
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <section className="mx-auto max-w-3xl pb-4 pt-14 text-center">
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-6xl">Free tools that work right here in this tab</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">Compress, convert and edit images, PDFs and more. Your files never leave your device.</p>
        <div className="mt-8 rounded-2xl border border-border bg-card px-5 py-10">
          <Upload className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
          <p className="mt-2 text-lg font-semibold">Drop any file to start</p>
          <button type="button" className="mt-3 inline-flex h-11 items-center rounded-lg bg-cta px-5 font-semibold text-cta-foreground hover:bg-cta-hover">
            Choose files
          </button>
          <p className="mt-3 text-[13.5px] text-muted-foreground">Photos, PDFs, tables and more. Up to 50 files at once.</p>
        </div>
        <div className="mt-3">
          <SearchField label="Or search: what do you want to do?" />
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4" aria-hidden="true" /> Nothing is uploaded
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserX className="size-4" aria-hidden="true" /> No sign-up
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Stamp className="size-4" aria-hidden="true" /> No watermark
          </span>
        </div>
      </section>

      <H2>Popular tools</H2>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {popular.map((t) => (
          <Link key={t.slug} href={`/${t.slug}`} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground">
            <t.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>
              <b className="block font-medium">{t.name}</b>
              <span className="text-[13px] text-muted-foreground">{t.short}</span>
            </span>
          </Link>
        ))}
      </div>

      <H2>Your recent tools</H2>
      <div className="flex flex-wrap items-center gap-2">
        {popular.slice(0, 2).map((t) => (
          <Link key={t.slug} href={`/${t.slug}`} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3.5 text-sm font-medium hover:bg-muted">
            <t.icon className="size-4 text-muted-foreground" aria-hidden="true" />
            {t.name}
          </Link>
        ))}
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <History className="size-4" aria-hidden="true" /> Sample. Kept in this browser only.
        </span>
      </div>

      <div className="mb-3 mt-10 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Every tool, by section</h2>
        <Link href="/tools" className="text-sm font-semibold underline underline-offset-4">
          See all tools →
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((s) => (
          <article key={s.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="m-2 mb-0 grid h-24 place-items-center rounded-xl bg-muted">
              <s.icon className="size-9" aria-hidden="true" />
            </div>
            <div className="p-4">
              <b className="block text-[17px] font-semibold">{s.name}</b>
              <p className="mt-1 text-[13.5px] text-muted-foreground">{s.line}</p>
              <ul className="mt-2 flex flex-col gap-1 text-[14px]">
                {popularOf(s)
                  .filter((p) => p.live)
                  .map((p) => (
                    <li key={p.name}>
                      <Link href={p.href} className="inline-flex items-center gap-2 hover:underline">
                        <p.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        {p.name}
                      </Link>
                    </li>
                  ))}
              </ul>
              <Link href={s.href} className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">
                All {liveItemsOf(s).length} {s.name.toLowerCase()} tools →
              </Link>
            </div>
          </article>
        ))}
        <Link href="/tools" className="flex flex-col justify-end gap-1 rounded-2xl border border-border bg-card p-4 hover:border-muted-foreground">
          <LayoutGrid className="mb-auto size-7" aria-hidden="true" />
          <b className="text-lg font-semibold">All {LIVE_TOOLS.length} tools</b>
          <span className="text-sm text-muted-foreground">Every section on one page.</span>
        </Link>
      </div>
      {small.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Also here:{" "}
          {small
            .flatMap((s) => liveItemsOf(s))
            .map((i, n) => (
              <span key={i.href}>
                {n > 0 && ", "}
                <Link href={i.href} className="text-foreground underline underline-offset-4">
                  {i.name}
                </Link>
              </span>
            ))}
          . Their sections open when they have 3 tools.
        </p>
      )}

      <div className="mt-10">
        <Ad />
      </div>

      <section className="-mx-4 mt-10 bg-[#0f1115] px-4 py-10 text-[#f4f5f7] sm:-mx-6 sm:rounded-2xl sm:px-8 dark:bg-card">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Bootstrap+ for developers</h2>
            <p className="mt-2 text-[#a3a9b3]">Make your theme, copy components that already match it, and add icons. Everything is built on Bootstrap 5.</p>
            <Link href="/bootstrap" className="mt-3 inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
              Open Bootstrap+ <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["Theme Builder", "/theme-builder", SwatchBook, "Make your ui.css in six steps."],
                ["Components", "/components", Blocks, `${UI_COMPONENTS.length} parts that follow your theme.`],
                ["Icons", "/icons", Smile, "1,500+ icons to copy."],
              ] as const
            ).map(([n, h, I, d]) => (
              <Link key={n} href={h} className="rounded-2xl border border-[#2e333c] bg-[#1a1d23] p-3 hover:border-[#a3a9b3]">
                <div className="grid h-24 place-items-center rounded-xl bg-[#22262d]">
                  <I className="size-8" aria-hidden="true" />
                </div>
                <b className="mt-2 block font-semibold">{n}</b>
                <span className="text-[13px] text-[#a3a9b3]">{d}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <H2>Why your files stay private</H2>
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            [ShieldCheck, "Nothing is uploaded", "Every tool runs in this tab. Your photos and PDFs never reach a server."],
            [UserX, "No account", "Open a tool and start. There's nothing to sign up for."],
            [Stamp, "No watermark", "What you download is yours, exactly as you made it."],
          ] as const
        ).map(([I, b, p]) => (
          <div key={b} className="rounded-2xl border border-border bg-card p-5">
            <I className="size-5.5" aria-hidden="true" />
            <b className="mt-3 block font-semibold">{b}</b>
            <p className="mt-1 text-[14.5px] text-muted-foreground">{p}</p>
          </div>
        ))}
      </div>

      <H2>Questions</H2>
      <div className="max-w-3xl">
        <Faq
          items={[
            ["Are my files uploaded?", "No. Every tool runs inside your browser tab, so your files stay on your device. Nothing is sent to a server."],
            ["Is it free?", "Yes, every tool is free with no sign-up. Small ads keep the site running, and they never sit on top of your work."],
            ["Does it work on my phone?", "Yes. The tools work in phone browsers, and you can pick files from your photos or files app."],
            ["What is Bootstrap+?", "A theme builder, components and icons for Bootstrap 5 developers. It isn't made by or affiliated with the Bootstrap team."],
          ]}
        />
      </div>
    </div>
  );
}
