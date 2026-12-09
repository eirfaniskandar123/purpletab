"use client";

import { ArrowLeft, ArrowRight, CircleAlert, Download, Info } from "lucide-react";
import Link from "next/link";
import { componentFiles } from "@/lib/ui-theme/component-files";
import { GROUPS, UI_COMPONENTS, filesFor, type UiComponent } from "@/lib/ui-theme/components";
import { UI_RELEASE, UI_VERSION, versionName } from "@/lib/ui-theme/versions";
import { CodeBox, CopyButton } from "./Code";
import { DocExample, ExampleBox } from "./DocExample";
import { FileBrowser } from "./FileBrowser";
import { Sidebar, Toc } from "./Nav";
import { Playground } from "./Playground";
import { CodeLine, ScriptSetup, UI_JS_LINE, UI_JS_LINE_HTML } from "./ScriptSetup";
import { ThemeBar } from "./ThemeBar";
import { useLibrary } from "./useLibrary";
import { UpdateBanner, WhatsNewCard, WhatsNewLine } from "./WhatsNew";

const LINK = `<link rel="stylesheet" href="{{ asset('css/ui.css') }}">`;
const LINK_HTML = `<link rel="stylesheet" href="css/ui.css">`;
const proseCode =
  "[&_a]:text-accent-foreground [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:border [&_code]:border-border [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-foreground";

/** "Before you start" on the Add ui.css page: ui.css once, then copy. */
export function SetupNote({ html, both, script }: { html: boolean; both?: boolean; script?: boolean }) {
  const scriptLine = html ? UI_JS_LINE_HTML : UI_JS_LINE;
  const line = html ? LINK_HTML : LINK;
  return (
    <div className="mt-5 flex gap-3 rounded-xl border border-primary/30 bg-accent/60 p-4 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-2">
        <p>
          <b>Before you start:</b> add <code className="font-mono">ui.css</code> once, after Bootstrap. It has a default look, so that&apos;s all you need. Your own Bootstrap styles don&apos;t change.
        </p>
        <div className="flex items-start gap-2 overflow-hidden rounded-lg border border-border bg-surface px-3 py-1.5">
          <code className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere font-mono text-[12.5px] text-zinc-300">{line}</code>
          <CopyButton text={line} label="Copy the ui.css line" />
        </div>
        {script && (
          <>
            <p>
              {both ? "Select menus, colour fields and charts also need" : "This one also needs"} <code className="font-mono">ui.js</code>, the script for ui.css. Add it once, in your layout after ui.css:
            </p>
            <div className="flex items-start gap-2 overflow-hidden rounded-lg border border-border bg-surface px-3 py-1.5">
              <code className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere font-mono text-[12.5px] text-zinc-300">{scriptLine}</code>
              <CopyButton text={scriptLine} label="Copy the ui.js line" />
            </div>
          </>
        )}
        <p className="text-muted-foreground">
          <a href="/ui.css" download="ui.css" className="font-medium text-primary hover:underline">
            Download ui.css (default look)
          </a>{" "}
          {script && (
            <>
              ·{" "}
              <a href="/ui.js" download="ui.js" className="font-medium text-primary hover:underline">
                Download ui.js
              </a>{" "}
            </>
          )}
          · Want your own colours, font and corners?{" "}
          <Link href="/theme-builder" className="font-medium text-primary hover:underline">
            Make your own in Theme Builder
          </Link>{" "}
          (optional).
        </p>
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 pt-16">
      <h2 id={`${id}-h`} className="mb-3 text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="relative pl-11">
    <span className="absolute left-0 top-0 grid size-7 place-items-center rounded-full bg-accent font-mono text-[13px] text-accent-foreground">{n}</span>
    {children}
  </li>
);

const dl = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-medium hover:border-primary/60";

/** What to add once, and which files to save. Components that need ui.js say so first. */
function BeforeYouStart({ c, html }: { c: UiComponent; html: boolean }) {
  const files = filesFor(c).length;
  const icons = componentFiles(c).find((f) => f.section === "Icons")?.icons;
  return (
    <Section id="setup" title="Before you start">
      {c.script && (
        <p className="mb-5 flex max-w-[72ch] gap-3 rounded-xl border border-primary/35 bg-accent/50 px-4 py-3 text-[14.5px] text-muted-foreground">
          <Info className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <b className="font-medium text-foreground">This component needs ui.js</b> to work, as well as ui.css. Use ui.js {UI_RELEASE} or later. If you added an older one, replace it.
          </span>
        </p>
      )}
      <ol className="flex max-w-195 flex-col gap-7">
        <Step n={1}>
          <p className="mb-2.5">Add {c.script ? "ui.css and ui.js" : "ui.css"} to your layout, once{c.script ? "" : ", after Bootstrap"}.</p>
          <div className="flex flex-col gap-2">
            <CodeLine code={html ? LINK_HTML : LINK} label="Copy the ui.css line" />
            {c.script && <CodeLine code={html ? UI_JS_LINE_HTML : UI_JS_LINE} label="Copy the ui.js line" />}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <a href="/ui.css" download="ui.css" className={dl}>
              <Download className="size-3.5" aria-hidden="true" /> ui.css (default look)
            </a>
            {c.script && (
              <a href="/ui.js" download="ui.js" className={dl}>
                <Download className="size-3.5" aria-hidden="true" /> ui.js {UI_RELEASE}
              </a>
            )}
            <Link href="/theme-builder" className={dl}>
              Your own look: Theme Builder
            </Link>
          </div>
          {c.script && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Can&apos;t add a file? Paste the script instead</summary>
              <div className="mt-3">
                <ScriptSetup html={html} compact />
              </div>
            </details>
          )}
        </Step>
        <Step n={2}>
          <p className={`text-muted-foreground ${proseCode}`}>
            <span className="text-foreground">
              For Blade, save {files === 1 ? "the component file" : `the ${files} component files`} in <code>resources/views/components/pt</code>.
            </span>{" "}
            {files === 1 ? "It's" : "They're"} in <a href="#files">Component files</a> below. Plain HTML needs no files.
          </p>
        </Step>
        {icons && (
          <Step n={3}>
            <p className={`text-muted-foreground ${proseCode}`}>
              <span className="text-foreground">
                For Blade, add its icons to <code>public/ui-icons.min.svg</code>. Without them, the icons show blank.
              </span>{" "}
              Copy the lines from <a href="#files">Component files</a>, or <Link href={`/icons?add=${icons.join(",")}`}>export the file from Icons</Link>.
            </p>
          </Step>
        )}
      </ol>
    </Section>
  );
}

export function ComponentDoc({ id }: { id: string }) {
  const lib = useLibrary();
  const i = UI_COMPONENTS.findIndex((x) => x.id === id);
  const c = UI_COMPONENTS[i];
  const prev = UI_COMPONENTS[i - 1];
  const next = UI_COMPONENTS[i + 1];
  const group = GROUPS.find((g) => g.id === c.group)!;
  const [hero, ...rest] = c.examples;
  const toc: ([string, string] | [string, string, "sub"])[] = [
    [hero.id, hero.title],
    ["setup", "Before you start"],
    ...(c.basic ? ([["usage", "Usage"]] as [string, string][]) : []),
    ...(c.id === "button" ? ([["playground", "Playground"]] as [string, string][]) : []),
    ...(rest.length ? ([["examples", "Examples"], ...rest.map((e) => [e.id, e.title, "sub"] as [string, string, "sub"])] as ([string, string] | [string, string, "sub"])[]) : []),
    ...(c.realData ? ([["real-data", "Real data implementation"]] as [string, string][]) : []),
    ["options", "Options"],
    ["accessibility", "Accessibility"],
    ["files", "Component files"],
  ];
  return (
    <div className="mx-auto grid max-w-360 grid-cols-[minmax(0,1fr)] gap-x-10 px-4 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_12rem]">
      <Sidebar current={c.id} />
      <main className="min-w-0 pb-24 pt-8 lg:pt-12">
        <WhatsNewLine lib={lib} />
        <p className="text-sm text-muted-foreground">
          <Link href="/components" className="hover:text-foreground">
            Components
          </Link>{" "}
          / {group.label}
        </p>
        <h1 className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-4xl font-semibold tracking-tight sm:text-[2.6rem]">
          {c.name}
          {c.since === UI_VERSION && <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-semibold tracking-normal text-accent-foreground">New in {versionName(UI_VERSION)}</span>}
        </h1>
        <p className="mt-3 max-w-[64ch] text-lg text-muted-foreground">{c.lede}</p>

        <div className="mt-8" />
        <ThemeBar lib={lib} code={false} />
        <UpdateBanner lib={lib} />
        {lib.fileVersion !== null && lib.fileVersion < (c.since ?? 1) && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100/90">
            <CircleAlert className="size-4 shrink-0 text-amber-400" aria-hidden="true" />
            Your ui.css ({versionName(lib.fileVersion)}) doesn&apos;t have the {c.name.toLowerCase()} yet. The previews show it with the updated file.
          </p>
        )}

        <section id={hero.id} aria-label={hero.title} className="scroll-mt-20 pt-6">
          <ExampleBox c={c} e={hero} lib={lib} />
          {hero.text && <p className={`mt-3 max-w-[66ch] text-sm text-muted-foreground ${proseCode}`} dangerouslySetInnerHTML={{ __html: hero.text }} />}
        </section>

        <BeforeYouStart c={c} html={lib.lang === "html"} />

        {c.basic && (
          <Section id="usage" title="Usage">
            <p className={`mb-4 max-w-[66ch] text-muted-foreground ${proseCode}`} dangerouslySetInnerHTML={{ __html: c.basic.text }} />
            <CodeBox title="Blade" code={c.basic.code} copyLabel="Copy the usage example" />
          </Section>
        )}

        {c.id === "button" && <Playground lib={lib} />}

        {rest.length > 0 && (
          <section id="examples" aria-labelledby="examples-h" className="scroll-mt-20 pt-16">
            <h2 id="examples-h" className="text-2xl font-semibold tracking-tight">
              Examples
            </h2>
            {rest.map((e) => (
              <DocExample key={e.id} c={c} e={e} lib={lib} />
            ))}
          </section>
        )}

        {c.realData && (
          <Section id="real-data" title="Real data implementation">
            <p className={`mb-5 max-w-[66ch] text-muted-foreground ${proseCode}`} dangerouslySetInnerHTML={{ __html: c.realData.text }} />
            <div className="flex flex-col gap-4">
              {c.realData.files.map((f) => (
                <CodeBox key={f.path} title={f.path} code={f.code} copyLabel={`Copy ${f.path}`} />
              ))}
              <ExampleBox c={c} e={c.realData.preview} lib={lib} />
            </div>
            <p className={`mt-4 max-w-[66ch] text-sm text-muted-foreground ${proseCode}`} dangerouslySetInnerHTML={{ __html: c.realData.next }} />
          </Section>
        )}

        <Section id="options" title="Options">
          <div className="overflow-x-auto">
            <table className="w-full min-w-130 text-left text-[14.5px]">
              <thead className="text-[13px] text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="py-2.5 pr-4 font-medium">
                    Option
                  </th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">
                    Default
                  </th>
                  <th scope="col" className="py-2.5 font-medium">
                    What it does
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.options.map(([name, def, what]) => (
                  <tr key={name} className="border-b border-border align-top">
                    <td className="whitespace-nowrap py-3.5 pr-4">
                      <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-accent-foreground">{name}</code>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-[12.5px] text-muted-foreground">{def}</td>
                    <td className={`py-3.5 text-muted-foreground ${proseCode}`} dangerouslySetInnerHTML={{ __html: what }} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="accessibility" title="Accessibility">
          <ul className={`flex max-w-[70ch] flex-col gap-3 text-muted-foreground [&_b]:font-medium [&_b]:text-foreground ${proseCode}`}>
            {c.a11y.map((a) => (
              <li key={a} dangerouslySetInnerHTML={{ __html: a }} />
            ))}
          </ul>
        </Section>

        <Section id="files" title="Component files">
          <p className={`mb-4 max-w-[68ch] text-muted-foreground ${proseCode}`}>
            Save these in <code>resources/views/components/pt</code>, then use <code>&lt;{c.tag}&gt;</code> anywhere. Plain HTML needs no files: copy the HTML from the examples.
          </p>
          <FileBrowser c={c} />
        </Section>

        <nav aria-label="Next and previous" className="mt-16 grid grid-cols-2 gap-3 border-t border-border pt-6">
          {prev ? (
            <Link href={`/components/${prev.id}`} className="flex flex-col rounded-xl border border-border px-4 py-3 font-medium hover:border-primary/60">
              <span className="text-xs font-normal text-muted-foreground">Previous</span>
              <span className="flex items-center gap-1.5">
                <ArrowLeft className="size-4" aria-hidden="true" />
                {prev.name}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/components/${next.id}`} className="flex flex-col items-end rounded-xl border border-border px-4 py-3 text-right font-medium hover:border-primary/60">
              <span className="text-xs font-normal text-muted-foreground">Next</span>
              <span className="flex items-center gap-1.5">
                {next.name}
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </Link>
          )}
        </nav>
      </main>
      <Toc items={toc} top={<WhatsNewCard lib={lib} />} />
    </div>
  );
}
