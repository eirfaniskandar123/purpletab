"use client";

import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { DT_PHONE, DT_WIDE } from "@/lib/ui-theme/datatables-preview";
import { versionName } from "@/lib/ui-theme/versions";
import { CodeBox } from "./Code";
import { LazyFrame } from "./LazyFrame";
import { SearchButton, Sidebar, Toc } from "./Nav";
import { ThemeBar } from "./ThemeBar";
import { useLibrary } from "./useLibrary";
import { UpdateBanner, WhatsNewCard, WhatsNewLine } from "./WhatsNew";

const prose = "max-w-[68ch] text-muted-foreground [&_code]:rounded [&_code]:border [&_code]:border-border [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:text-foreground [&_b]:font-medium [&_b]:text-foreground";

/** DataTables' own Bootstrap 5 CSS (and Responsive's), copied from the npm packages by scripts/copy-vendor.mjs. */
const DT_CSS = ["/vendor/datatables/datatables.bootstrap5.min.css"];

const ONE_TABLE = `<div class="ui-datatables">
  <table id="orders" class="table table-striped" style="width: 100%">
    …
  </table>
</div>

<script>
  new DataTable('#orders', { responsive: true });
</script>`;

const EVERY_PAGE = `{{-- resources/views/layouts/app.blade.php --}}
<body class="ui-datatables">`;

const COVERS: [string, string][] = [
  ["DataTables 1.x and 2.x", "Their class names differ (.dataTables_wrapper, .dt-container); both are covered."],
  ["Plain or Bootstrap 5", "With DataTables' own CSS or its Bootstrap 5 CSS (dataTables.bootstrap5.css)."],
  ["Search, entries menu, info, pages", "Drawn like ui.css fields and pages, in your corners and colours."],
  ["Sorting arrows", "The sorted column's arrow in your main colour."],
  ["Responsive", "A round + button opens a row with the folded columns; − closes it."],
  ["scrollX and scrollY", "The header and body parts DataTables splits the table into stay one box."],
  ["Striped, hover, ticked rows", "table-striped or stripe, hover, and the Select extension's ticked rows."],
  ["Light and dark", 'Follows data-bs-theme="dark", like the rest of ui.css.'],
  ["Only DataTables", "With the class on <body>, other tables and Laravel's ->links() pagination stay as they are."],
];

const TOC: [string, string][] = [
  ["add", "Add it"],
  ["look", "How it looks"],
  ["phones", "On phones"],
  ["covers", "What it covers"],
  ["leave-out", "Leave it out"],
];

export function DataTablesDoc() {
  const lib = useLibrary();
  const old = lib.fileVersion !== null && lib.fileVersion < 5;
  const theme = { css: lib.css, mode: lib.mode, font: lib.font };
  return (
    <div className="mx-auto grid max-w-360 grid-cols-[minmax(0,1fr)] gap-x-10 px-4 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)_12rem]">
      <Sidebar current="datatables" />
      <main className="min-w-0 pb-20 pt-6">
        <div className="mb-4 flex justify-end">
          <SearchButton />
        </div>
        <WhatsNewLine lib={lib} />
        <p className="text-sm font-medium text-primary">Getting started</p>
        <h1 className="mt-1 flex flex-wrap items-center gap-x-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Using DataTables
        </h1>
        <p className={`mt-2 text-lg ${prose}`}>
          Pages that use the DataTables jQuery plugin can keep their code. One class gives them your theme&apos;s look: the search box, the entries menu, the sorting arrows, the pages, and Responsive&apos;s rows on phones.
        </p>
        <div className="mt-6" />
        <ThemeBar lib={lib} />
        <UpdateBanner lib={lib} />
        {old && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100/90">
            <CircleAlert className="size-4 shrink-0 text-amber-400" aria-hidden="true" />
            Your ui.css ({versionName(lib.fileVersion ?? 1)}) doesn&apos;t have the DataTables look yet. The previews show it with the updated file.
          </p>
        )}

        <section id="add" aria-labelledby="add-h" className="scroll-mt-20 pt-10">
          <h2 id="add-h" className="mb-2 text-xl font-semibold tracking-tight">
            Add it
          </h2>
          <ol className={`list-decimal space-y-1.5 pl-5 ${prose}`}>
            <li>
              Use ui.css 2.4 or later. It can go before or after DataTables&apos; CSS: either way works.
            </li>
            <li>
              Put <code>&lt;div class=&quot;ui-datatables&quot;&gt;</code> around the table. Nothing changes without that class, so adding ui.css never changes a DataTables page by itself.
            </li>
          </ol>
          <CodeBox title="One table" code={ONE_TABLE} copyLabel="Copy the DataTables example" className="mt-3" />
          <p className={`mt-4 ${prose}`}>For every page at once, put the class on the page itself:</p>
          <CodeBox title="Every page" code={EVERY_PAGE} copyLabel="Copy the layout line" className="mt-3" />
        </section>

        <section id="look" aria-labelledby="look-h" className="scroll-mt-20 pt-10">
          <h2 id="look-h" className="mb-2 text-xl font-semibold tracking-tight">
            How it looks
          </h2>
          <p className={prose}>DataTables 2 with its Bootstrap 5 CSS, sorted by Customer. Switch the theme above to see it follow.</p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
            <LazyFrame title="Preview of DataTables with ui.css" html={`<div class="ui-datatables">${DT_WIDE}</div>`} theme={theme} minHeight={420} stylesheets={DT_CSS} />
          </div>
        </section>

        <section id="phones" aria-labelledby="phones-h" className="scroll-mt-20 pt-10">
          <h2 id="phones-h" className="mb-2 text-xl font-semibold tracking-tight">
            On phones
          </h2>
          <p className={prose}>
            With DataTables&apos; Responsive extension (<code>responsive: true</code>), columns that don&apos;t fit fold away, and a round <b>+</b> opens them underneath.
          </p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
            <LazyFrame title="Preview of DataTables on a phone" html={`<div class="ui-datatables" style="max-width: 23rem; margin: 0 auto">${DT_PHONE}</div>`} theme={theme} minHeight={480} stylesheets={DT_CSS} />
          </div>
        </section>

        <section id="covers" aria-labelledby="covers-h" className="scroll-mt-20 pt-10">
          <h2 id="covers-h" className="mb-2 text-xl font-semibold tracking-tight">
            What it covers
          </h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-120 text-left text-sm">
              <tbody>
                {COVERS.map(([a, b]) => (
                  <tr key={a} className="border-t border-border align-top first:border-t-0">
                    <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">
                      {a}
                    </th>
                    <td className="px-3 py-2 text-muted-foreground">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={`mt-3 ${prose}`}>Other extensions, like Buttons or SearchPanes, keep their own look.</p>
        </section>

        <section id="leave-out" aria-labelledby="leave-out-h" className="scroll-mt-20 pt-10">
          <h2 id="leave-out-h" className="mb-2 text-xl font-semibold tracking-tight">
            Leave it out
          </h2>
          <p className={prose}>
            No DataTables in your project? In{" "}
            <Link href="/theme-builder" className="font-medium text-primary hover:underline">
              Theme Builder
            </Link>
            &apos;s Export step, untick DataTables to keep it out of your ui.css.
          </p>
        </section>
      </main>
      <Toc items={TOC} top={<WhatsNewCard lib={lib} />} />
    </div>
  );
}
