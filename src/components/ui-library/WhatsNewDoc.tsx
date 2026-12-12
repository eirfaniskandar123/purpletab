"use client";

import Link from "next/link";
import { RELEASES, UI_RELEASE, UI_VERSION, versionName } from "@/lib/ui-theme/versions";
import { CodeBox } from "./Code";
import { ScriptSetup } from "./ScriptSetup";
import { SearchButton, Sidebar, Toc } from "./Nav";
import { ThemeChoice } from "./ThemeBar";
import { useLibrary } from "./useLibrary";
import { UpdateBanner, WhatsNewCard } from "./WhatsNew";

const HEADER = `/*! ui.css · My shop · version ${UI_RELEASE} · made with LocalTab Theme Builder
 *  @settings {"v":1,"name":"My shop", … } */
:root {
  --ui-version: ${UI_VERSION};
  …
}`;

/** "2.5.0" → "v2-5-0", for the page's section links. */
const anchor = (version: string) => `v${version.replace(/\./g, "-")}`;

const prose = "max-w-[68ch] text-muted-foreground [&_code]:rounded [&_code]:border [&_code]:border-border [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-foreground";

export function WhatsNewDoc() {
  const lib = useLibrary();
  return (
    <div className="mx-auto grid max-w-360 grid-cols-[minmax(0,1fr)] gap-x-10 px-4 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_12rem]">
      <Sidebar current="whats-new" />
      <main className="min-w-0 pb-20 pt-6">
        <div className="mb-4 flex justify-end">
          <SearchButton />
        </div>
        <p className="text-sm font-medium text-primary">Getting started</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">What&apos;s new</h1>
        <p className={`mt-2 text-lg ${prose}`}>
          Each ui.css says its version in its first line. When a new version adds components, get your ui.css again and replace the old file. Your pages keep working, because nothing is removed or renamed.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Check your ui.css:</span>
          <ThemeChoice lib={lib} />
          {lib.fileVersion !== null && lib.fileVersion >= UI_VERSION && <span className="text-success">{lib.file?.label} is {versionName(lib.fileVersion)}, up to date.</span>}
        </div>
        <UpdateBanner lib={lib} />

        <section id="bootstrap-only" aria-labelledby="bootstrap-only-h" className="scroll-mt-20 pt-10">
          <p className="font-mono text-xs text-muted-foreground">Note · December 2026</p>
          <h2 id="bootstrap-only-h" className="mt-1 text-xl font-semibold tracking-tight">
            Bootstrap only
          </h2>
          <div className={`mt-3 flex flex-col gap-2 ${prose}`}>
            <p>The components are now made for Bootstrap only. The Tailwind version of ui.css is gone, and so is its download link.</p>
            <p>
              Already have a Tailwind ui.css? Open it in Theme Builder&apos;s first step and download it again. Your colours, font and corners stay the same, and you get the Bootstrap file.
            </p>
          </div>
        </section>

        {RELEASES.map((r) => (
          <section key={r.version} id={anchor(r.version)} aria-labelledby={`${anchor(r.version)}-h`} className="scroll-mt-20 pt-10">
            <p className="font-mono text-xs text-muted-foreground">
              {r.version} · {r.date}
            </p>
            <h2 id={`${anchor(r.version)}-h`} className="mt-1 text-xl font-semibold tracking-tight">
              {r.title}
            </h2>
            <ul className={`mt-3 flex list-disc flex-col gap-1.5 pl-5 ${prose}`}>
              {r.items.map((it) => (
                <li key={it.text}>
                  {it.href ? (
                    <Link href={it.href} className="font-medium text-foreground hover:text-primary hover:underline">
                      {it.text}
                    </Link>
                  ) : (
                    it.text
                  )}
                  {it.isNew && <span className="ml-1.5 rounded-full bg-primary/20 px-1.5 text-[10.5px] font-semibold text-accent-foreground">New</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section id="ui-js" aria-labelledby="ui-js-h" className="scroll-mt-20 pt-10">
          <h2 id="ui-js-h" className="mb-3 text-xl font-semibold tracking-tight">
            ui.js, the script
          </h2>
          <ScriptSetup />
          <p className={`mt-3 ${prose}`}>
            Since 2.2 the select menu and colour field Blade files no longer paste the script into the page; add ui.js once instead. Pages that already have the pasted script keep working, and having both is fine.
          </p>
        </section>

        <section id="version" aria-labelledby="version-h" className="scroll-mt-20 pt-10">
          <h2 id="version-h" className="text-xl font-semibold tracking-tight">
            How a ui.css says its version
          </h2>
          <p className={`mt-2 ${prose}`}>
            In its first line, as three numbers: {UI_RELEASE}. The first number changes only when the design changes and your pages need changes too. The second goes up when components are added. The third goes up for fixes.
          </p>
          <p className={`mt-2 ${prose}`}>
            <code>--ui-version</code> holds a single whole number instead ({UI_VERSION} for {UI_RELEASE}), so scripts can compare it. It goes up by one whenever the second number does.
          </p>
          <p className={`mt-2 ${prose}`}>
            Files made before December 2026 said &ldquo;version 1&rdquo; to &ldquo;version 6&rdquo;. Those are 2.0 to 2.5 and keep working. A ui.css with no version at all is 2.0.
          </p>
          <p className={`mt-2 ${prose}`}>
            To update, choose <b className="text-foreground">Use my ui.css</b> above and download the updated file, or open it in Theme Builder&apos;s first step. Your settings are inside the file, so the new one looks the same.
          </p>
          <CodeBox title="public/css/ui.css" code={HEADER} copyLabel="Copy the example header" className="mt-3" />
        </section>
      </main>
      <Toc
        items={[
          ["bootstrap-only", "Bootstrap only"],
          ...RELEASES.map((r): [string, string] => [anchor(r.version), `Version ${r.version}`]),
          ["ui-js", "ui.js, the script"],
          ["version", "How a ui.css says its version"],
        ]}
        top={<WhatsNewCard lib={lib} />}
      />
    </div>
  );
}
