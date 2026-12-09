/**
 * Tables in ui.css (2.4).
 *
 * - tableClasses: more for .ui-table: compact rows, a header that stays put (ui-table-sticky), the
 *   ticked-row look (tr[aria-selected="true"]) and the short phone pagination ("2 of 10").
 * - tableModes: what a table does on a narrow screen, chosen on a box around .ui-table-wrap:
 *   <div data-ui-mobile="cards|scroll|columns">. It goes by the box's own width (a container
 *   query), so a table in a narrow card or side panel changes too.
 * - dataTablesSkin: DataTables (the jQuery plugin, 1.x and 2.x, plain or with Bootstrap 5, and its
 *   Responsive extension) in the theme's look, inside <div class="ui-datatables"> (or on <body>).
 *   Only inside that class, so adding ui.css never changes a DataTables page by itself.
 */
import type { UiSettings } from "./settings";

const rule = (selector: string, lines: string[]) => `${selector} {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
const indent = (block: string) => block.replace(/^(?=.)/gm, "  ");
const heading = (title: string, ...notes: string[]) => {
  const top = `/* ${title} `.padEnd(76, "-");
  return notes.length ? `${top}\n${notes.map((n) => `   ${n}`).join("\n")} */` : `${top} */`;
};
const media = (query: string, rules: string[]) => `${query} {\n${indent(rules.join("\n"))}\n}`;
const SR = ["position: absolute;", "width: 1px;", "height: 1px;", "margin: -1px;", "padding: 0;", "overflow: hidden;", "clip: rect(0, 0, 0, 0);", "white-space: nowrap;", "border: 0;"];

/** Below this width a cards table turns into cards, and a columns table folds its priority 2 columns. */
export const TABLE_NARROW = "40rem";
/** Below this width a columns table folds its priority 3 columns. */
export const TABLE_MEDIUM = "48rem";

/** Classes for .ui-table and the pagination: in the component layer like the rest. */
export function tableClasses(s: UiSettings): string[] {
  const below = `@media (max-width: ${s.breakpoints.sm - 0.02}px)`;
  return [
    heading("Table: more", "ui-table-compact for tighter rows, ui-table-sticky for a header that stays (give .ui-table-wrap a max-height), tr[aria-selected=\"true\"] for a ticked row."),
    rule(".ui-table-compact th", ["padding-top: .4375rem;", "padding-bottom: .4375rem;"]),
    rule(".ui-table-compact td", ["padding-top: calc(.4375rem * var(--ui-space));", "padding-bottom: calc(.4375rem * var(--ui-space));"]),
    rule(".ui-table-sticky", ["border-collapse: separate;", "border-spacing: 0;"]),
    rule(".ui-table-sticky > thead > tr > th", ["position: sticky;", "top: 0;", "z-index: 2;"]),
    rule('.ui-table tbody tr[aria-selected="true"]', ["background-color: color-mix(in srgb, var(--ui-primary) 7%, transparent);"]),
    heading("Pagination on phones", 'li.ui-page-n on each number and <li class="ui-page-count" style="display: none">Page 2 of 10</li>: phones show the count instead of the numbers.', "The count is hidden by its own style, so an older ui.css never shows it; this one overrides that on phones."),
    rule(".ui-page-count", ["display: none;", "align-items: center;", "padding: 0 .5rem;", "font-size: var(--ui-fs-sm);", "white-space: nowrap;", "color: var(--ui-muted);", "font-variant-numeric: tabular-nums;"]),
    media(below, [rule(".ui-page-n", ["display: none;"]), rule(".ui-page-count", ["display: inline-flex !important;"])]),
  ];
}

/** The data table and its parts (2.5): in the component layer like the rest. */
export function dataTableClasses(): string[] {
  const fs = (k: number) => `font-size: calc(var(--ui-text-base) * ${k});`;
  return [
    heading(
      "Data table",
      '<div class="ui-dt" data-ui-dt> with a toolbar (search, filter menus, buttons), filter chips, a bulk bar, the table and a footer.',
      "Menus are <details class=\"ui-dt-menu\"> with a .ui-dt-pop, so they open without any script; ui.js closes them and keeps them on screen.",
    ),
    rule(".ui-dt", ["display: flex;", "flex-direction: column;", "gap: calc(.75rem * var(--ui-space));", "min-width: 0;"]),
    rule(".ui-dt-toolbar", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;", "margin: 0;"]),
    rule(".ui-dt-toolbar[hidden],\n.ui-dt-bulk[hidden]", ["display: none;"]),
    rule(".ui-dt-search", ["position: relative;", "flex: 1 1 14rem;", "min-width: 0;", "max-width: 20rem;"]),
    rule(".ui-dt-search > svg", ["position: absolute;", "top: 50%;", "left: .75em;", "width: 1.1em;", "height: 1.1em;", "color: var(--ui-muted);", "pointer-events: none;", "transform: translateY(-50%);"]),
    rule(".ui-dt-search > .ui-input", ["height: var(--ui-h-sm);", "padding-left: 2.4em;", "font-size: var(--ui-fs-sm);"]),
    "/* The toolbar's controls are a size smaller than the page's, with a quiet outline. */",
    rule(".ui-dt-toolbar .ui-btn:not(.ui-btn-lg, .ui-btn-link)", ["height: var(--ui-h-sm);", "font-size: var(--ui-fs-sm);"]),
    rule(".ui-dt-toolbar .ui-btn:not(.ui-btn-lg, .ui-btn-link, .ui-btn-icon)", ["padding-inline: calc(var(--ui-h-sm) * .38);"]),
    rule(".ui-dt-toolbar :where(.ui-btn-outline.ui-btn-secondary)", ["color: var(--ui-text);", "border-color: var(--ui-border);"]),
    rule(".ui-dt-actions", ["display: flex;", "flex-wrap: wrap;", "gap: .5rem;", "margin-left: auto;"]),
    rule(".ui-dt-menu", ["position: relative;", "display: inline-block;"]),
    rule(".ui-dt-menu > summary", ["list-style: none;"]),
    rule(".ui-dt-menu > summary::-webkit-details-marker", ["display: none;"]),
    rule(".ui-dt-pop", ["position: absolute;", "z-index: 1000;", "top: calc(100% + .25rem);", "left: 0;", "box-sizing: border-box;", "min-width: 12rem;", "padding: .375rem;", fs(0.9375), "text-align: left;", "white-space: normal;", "color: var(--ui-text);", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);", "box-shadow: var(--ui-shadow-raised);"]),
    rule(".ui-dt-menu-end > .ui-dt-pop", ["left: auto;", "right: 0;"]),
    rule(".ui-dt-pop > hr", ["margin: .25rem 0;", "border: 0;", "border-top: 1px solid var(--ui-border);", "opacity: 1;"]),
    rule(".ui-dt-options", ["display: grid;", "gap: .375rem;", "min-width: 0;", "margin: 0 0 .5rem;", "padding: .25rem .375rem;", "border: 0;"]),
    rule(".ui-dt-options > legend", ["float: none;", "width: auto;", "margin: 0 0 .125rem;", "padding: 0;", "font-size: .8125em;", "font-weight: 500;", "line-height: 1.5;", "color: var(--ui-muted);"]),
    rule(".ui-dt-item", ["display: flex;", "align-items: center;", "gap: .55rem;", "box-sizing: border-box;", "width: 100%;", "padding: .45rem .625rem;", "font: inherit;", "color: var(--ui-text);", "text-align: left;", "text-decoration: none;", "background: none;", "border: 0;", "border-radius: calc(var(--ui-radius) * .75);", "cursor: pointer;"]),
    rule(".ui-dt-item:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-dt-item:focus-visible", ["outline: none;", "box-shadow: 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(".ui-dt-item > svg", ["flex: none;", "width: 1.1em;", "height: 1.1em;", "color: var(--ui-muted);"]),
    rule(".ui-dt-item-danger,\n.ui-dt-item-danger > svg", ["color: var(--ui-danger-text);"]),
    rule(".ui-dt-item-danger:hover", ["color: var(--ui-danger-text);", "background-color: color-mix(in srgb, var(--ui-danger) 10%, transparent);"]),
    rule(".ui-dt-count", ["display: inline-grid;", "place-items: center;", "min-width: 1.25rem;", "height: 1.25rem;", "padding: 0 .3rem;", "font-size: .75rem;", "font-weight: 600;", "line-height: 1;", "color: var(--ui-primary-text);", "background-color: color-mix(in srgb, var(--ui-primary) 14%, transparent);", "border-radius: 999px;"]),
    rule(".ui-dt-chips", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .375rem;", fs(0.8125)]),
    rule(".ui-chip", ["display: inline-flex;", "align-items: center;", "gap: .25rem;", "padding: .125rem .25rem .125rem .625rem;", "color: var(--ui-text);", "background-color: var(--ui-surface);", "border: 1px solid var(--ui-border);", "border-radius: 999px;"]),
    rule(".ui-chip > b", ["font-weight: 600;"]),
    rule(".ui-chip > :is(a, button)", ["display: inline-grid;", "place-items: center;", "width: 1.25rem;", "height: 1.25rem;", "padding: 0;", "color: var(--ui-muted);", "text-decoration: none;", "background: none;", "border: 0;", "border-radius: 50%;", "cursor: pointer;"]),
    rule(".ui-chip > :is(a, button):hover", ["color: var(--ui-text);", "background-color: var(--ui-border);"]),
    rule(".ui-chip > :is(a, button):focus-visible", ["outline: none;", "box-shadow: 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(".ui-chip svg", ["width: .75rem;", "height: .75rem;"]),
    rule(".ui-dt-clear", ["font-weight: 500;", "color: var(--ui-primary-text);", "text-decoration: none;"]),
    rule(".ui-dt-clear:hover", ["text-decoration: underline;"]),
    rule(".ui-dt-bulk", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem;", "margin: 0;", "padding: .375rem .375rem .375rem .875rem;", fs(0.9375), "background-color: color-mix(in srgb, var(--ui-primary) 8%, var(--ui-bg));", "border: 1px solid color-mix(in srgb, var(--ui-primary) 35%, var(--ui-border));", "border-radius: var(--ui-radius);"]),
    rule(".ui-dt-selected", ["margin-right: auto;", "font-weight: 600;"]),
    rule(".ui-dt-foot", ["display: flex;", "flex-wrap: wrap;", "align-items: center;", "gap: .5rem 1rem;", fs(0.8125), "color: var(--ui-muted);", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-dt-info", ["margin: 0;"]),
    rule(".ui-dt-per", ["display: inline-flex;", "align-items: center;", "gap: .5rem;", "white-space: nowrap;"]),
    rule(".ui-dt-per > .ui-input", ["width: auto;"]),
    // As a select menu (ui.js), only as wide as its numbers.
    rule(".ui-dt-per > .ui-select", ["width: auto;", "min-width: 4.75rem;"]),
    rule(".ui-dt-foot > nav", ["margin-left: auto;"]),
    "/* Small square page buttons: the arrows say Previous and Next to screen readers only. */",
    rule(".ui-dt-foot .ui-page", ["min-width: 1.875rem;", "height: 1.875rem;", "padding: 0 .4rem;", "font-size: inherit;", "border: 1px solid var(--ui-border);"]),
    rule('.ui-dt-foot .ui-page[aria-current="page"]', ["border-color: var(--ui-primary);"]),
    rule(".ui-dt-foot .ui-page-gap", ["border-color: transparent;"]),
    rule(".ui-dt-foot .ui-page-label", SR),
    "/* Smaller text and tighter rows. :where() keeps compact rows and the phone layouts in charge. */",
    rule(":where(.ui-dt) .ui-table", [fs(0.875)]),
    rule(":where(.ui-dt) .ui-table th", ["padding-inline: .875rem;"]),
    rule(":where(.ui-dt) .ui-table td", ["padding-inline: .875rem;"]),
    rule(":where(.ui-dt) .ui-table:where(:not(.ui-table-compact)) td", ["padding-block: calc(.625rem * var(--ui-space));"]),
    rule(".ui-dt .ui-table .ui-table-empty", ["padding: 2.5rem 1rem;"]),
    heading("Table cells", "ui-num (numbers and money, right-aligned), ui-person (avatar, name and email), ui-cell-check and ui-cell-actions (narrow columns), ui-cell-id (order numbers and codes) and ui-cell-muted (less important columns)."),
    rule(".ui-table .ui-num", ["text-align: right;", "white-space: nowrap;", "font-variant-numeric: tabular-nums;"]),
    rule(".ui-table .ui-cell-check", ["width: 2.5rem;", "padding-right: 0;"]),
    rule(".ui-table .ui-cell-actions", ["width: 1%;", "white-space: nowrap;", "text-align: right;"]),
    rule(".ui-table .ui-cell-id", ["font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;", "font-size: .9em;", "white-space: nowrap;"]),
    rule(".ui-table .ui-cell-muted", ["color: var(--ui-muted);"]),
    rule(".ui-person", ["display: flex;", "align-items: center;", "gap: .625rem;", "min-width: 0;", "text-align: left;"]),
    rule(".ui-person > .ui-avatar", ["flex: none;"]),
    rule(".ui-person-text", ["display: flex;", "flex-direction: column;", "min-width: 0;", "line-height: 1.3;"]),
    rule(".ui-person-text > b", ["overflow: hidden;", "font-weight: 500;", "white-space: nowrap;", "text-overflow: ellipsis;"]),
    rule(".ui-person-text > small", ["overflow: hidden;", "font-size: .8125em;", "white-space: nowrap;", "text-overflow: ellipsis;", "color: var(--ui-muted);"]),
    rule(".ui-dt th[aria-sort] .ui-table-sort", ["color: var(--ui-text);"]),
    rule(".ui-table-sort:is(button)", ["padding: 0;", "font: inherit;", "background: none;", "border: 0;", "cursor: pointer;"]),
  ];
}

/** The three phone layouts. */
export function tableModes(): string[] {
  const box = (mode: string) => `[data-ui-mobile="${mode}"] > * > table`;
  const C = box("cards");
  const row = `${C} > tbody > tr`;
  const cell = `${row} > :is(td, th)`;
  const S = box("scroll");
  const first = `${S} > * > tr > :first-child`;
  const K = box("columns");
  // A data table row's tick box (or the heading's select all).
  const TICK = ":is([data-ui-select], [data-ui-select-all])";
  return [
    heading(
      "Tables on phones",
      '<div data-ui-mobile="cards|scroll|columns"><div class="ui-table-wrap"><table class="ui-table">…',
      "cards: each row becomes a card, each cell with its column name (data-label; ui.js fills it in).",
      "scroll: swipe sideways, with the first column staying put.",
      'columns: cells with data-priority="3" fold away below 48rem, data-priority="2" below 40rem; ui.js adds a button to show them.',
    ),
    rule("[data-ui-mobile]", ["container: ui-table / inline-size;", "width: 100%;", "min-width: 0;"]),

    "/* cards */",
    media(`@container ui-table (max-width: ${TABLE_NARROW})`, [
      rule('[data-ui-mobile="cards"] > *', ["overflow: visible;", "background: none;", "border: 0;", "border-radius: 0;"]),
      rule(C, ["display: block;"]),
      rule(`${C} > thead`, SR),
      rule(`${C} > tbody`, ["display: grid;", "gap: .75rem;"]),
      rule(row, ["display: grid;", "grid-template-columns: minmax(0, 1fr) auto;", "align-items: center;", "gap: .375rem 1rem;", "padding: .875rem 1rem;", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
      rule(`${row}[aria-selected="true"]`, ["background-color: color-mix(in srgb, var(--ui-primary) 6%, var(--ui-bg));", "border-color: color-mix(in srgb, var(--ui-primary) 45%, var(--ui-border));"]),
      rule(cell, ["display: block;", "grid-column: 1 / -1;", "min-width: 0;", "padding: 0;", "text-align: right;", "background: none;", "border: 0;"]),
      rule(`${cell}[data-label]::before`, ["content: attr(data-label);", "float: left;", "margin-right: 1rem;", "font-size: .875em;", "font-weight: 500;", "color: var(--ui-muted);"]),
      "/* The first cell is the card's title (no label); a last cell without a label (actions) sits beside it. */",
      rule(`${cell}:first-child`, ["grid-column: 1;", "font-weight: 600;", "text-align: left;"]),
      rule(`${cell}:first-child::before`, ["content: none;"]),
      rule(`${cell}:last-child:not([data-label]):not(:first-child)`, ["grid-column: 2;", "grid-row: 1;", "text-align: right;", "white-space: nowrap;"]),
      rule(`${cell}[colspan]`, ["grid-column: 1 / -1;", "font-weight: 400;", "text-align: center;"]),
      "/* A row with a tick box first (data table): the box, the title and the actions share the top line. Columns hidden with the column picker stay hidden. */",
      rule(`${cell}[hidden]`, ["display: none !important;"]),
      rule(`${row}:has(> :first-child [data-ui-select])`, ["grid-template-columns: auto minmax(0, 1fr) auto;"]),
      rule(`${row}:has(> :first-child [data-ui-select]) > :is(td, th):first-child`, ["grid-column: 1;", "grid-row: 1;", "width: auto;"]),
      rule(`${row}:has(> :first-child [data-ui-select]) > :is(td, th):nth-child(2)`, ["grid-column: 2;", "grid-row: 1;", "font-weight: 600;", "text-align: left;"]),
      rule(`${row}:has(> :first-child [data-ui-select]) > :is(td, th):nth-child(2)::before`, ["content: none;"]),
      rule(`${row}:has(> :first-child [data-ui-select]) > :is(td, th):last-child:not([data-label]):not(:nth-child(-n + 2))`, ["grid-column: 3;", "grid-row: 1;"]),
    ]),

    "/* scroll */",
    rule(S, ["border-collapse: separate;", "border-spacing: 0;"]),
    rule(first, ["position: sticky;", "left: 0;", "z-index: 1;", "background-color: var(--ui-bg);"]),
    rule(`${S} > thead > tr > :first-child`, ["z-index: 3;", "background-color: var(--ui-surface);"]),
    "/* ui.js marks a table that's been scrolled, for a line along the column that stays. */",
    rule(`[data-ui-mobile="scroll"] > [data-ui-scrolled] > table > * > tr > :first-child`, ["box-shadow: inset -1px 0 0 var(--ui-border), 8px 0 10px -8px color-mix(in srgb, var(--ui-text) 30%, transparent);"]),
    "/* With a tick box first (data table), the next column stays too, beside it. */",
    rule(`${S} > * > tr:has(> :first-child ${TICK}) > :nth-child(2)`, ["position: sticky;", "left: 2.5rem;", "z-index: 1;", "background-color: var(--ui-bg);"]),
    rule(`${S} > thead > tr:has(> :first-child ${TICK}) > :nth-child(2)`, ["z-index: 3;", "background-color: var(--ui-surface);"]),
    rule(`[data-ui-mobile="scroll"] > [data-ui-scrolled] > table > * > tr:has(> :first-child ${TICK}) > :first-child`, ["box-shadow: none;"]),
    "/* A data table keeps each cell on one line, and its tick column as wide as the next one expects. */",
    rule('.ui-dt [data-ui-mobile="scroll"] td', ["white-space: nowrap;"]),
    rule('.ui-dt [data-ui-mobile="scroll"] .ui-cell-check > .ui-check', ["min-width: calc(2.5rem - .875rem);"]),
    rule(`[data-ui-mobile="scroll"] > [data-ui-scrolled] > table > * > tr:has(> :first-child ${TICK}) > :nth-child(2)`, ["box-shadow: inset -1px 0 0 var(--ui-border), 8px 0 10px -8px color-mix(in srgb, var(--ui-text) 30%, transparent);"]),

    "/* columns */",
    rule(`${K} > tbody > tr > :first-child`, ["white-space: nowrap;"]),
    rule(`${K} > tbody > tr:has(> :first-child ${TICK}) > :nth-child(2)`, ["white-space: nowrap;"]),
    media(`@container ui-table (max-width: ${TABLE_MEDIUM})`, [rule(`${K} > * > tr > [data-priority="3"]`, ["display: none;"])]),
    media(`@container ui-table (max-width: ${TABLE_NARROW})`, [rule(`${K} > * > tr > [data-priority="2"]`, ["display: none;"])]),
    "/* A data table on a phone also drops the initials and email, so the name, total and menu fit. */",
    media(`@container ui-table (max-width: ${TABLE_NARROW})`, [
      rule('.ui-dt [data-ui-mobile="columns"] :is(.ui-person > .ui-avatar, .ui-person-text > small)', ["display: none;"]),
      rule('.ui-dt [data-ui-mobile="columns"] .ui-person-text > b', ["white-space: normal;"]),
      rule('.ui-dt [data-ui-mobile="columns"] .ui-table :is(th, td)', ["padding-inline: .3125rem;"]),
      rule('.ui-dt [data-ui-mobile="columns"] .ui-table :is(th, td):first-child', ["padding-left: .5rem;"]),
      rule('.ui-dt [data-ui-mobile="columns"] .ui-table :is(th, td):last-child', ["padding-right: 0;"]),
    ]),
    rule(".ui-table-more", [
      "display: inline-grid;",
      "place-items: center;",
      "width: 1.5rem;",
      "height: 1.5rem;",
      "margin: -.125rem .5rem -.125rem 0;",
      "padding: 0;",
      "vertical-align: middle;",
      "color: var(--ui-muted);",
      "background: none;",
      "border: 0;",
      "border-radius: var(--ui-radius);",
      "cursor: pointer;",
    ]),
    rule(".ui-table-more:hover", ["color: var(--ui-text);", "background-color: var(--ui-surface);"]),
    rule(".ui-table-more:focus-visible", ["outline: none;", "box-shadow: 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(".ui-table-more[hidden]", ["display: none;"]),
    rule(".ui-table-more > svg", ["width: 1rem;", "height: 1rem;", "transition: transform var(--ui-fast) var(--ui-ease);"]),
    rule('.ui-table-more[aria-expanded="true"] > svg', ["transform: rotate(90deg);"]),
    rule(".ui-table-details > td", ["padding: .25rem 1rem .875rem 2.75rem !important;", "background-color: var(--ui-bg);", "border-top: 0 !important;"]),
    rule(".ui-table-details dl", ["display: grid;", "grid-template-columns: minmax(0, auto) minmax(0, 1fr);", "gap: .375rem 1rem;", "margin: 0;", "font-size: .9375em;"]),
    rule(".ui-table-details dt", ["font-weight: 500;", "color: var(--ui-muted);"]),
    rule(".ui-table-details dd", ["margin: 0;", "min-width: 0;"]),
  ];
}

/** DataTables (the jQuery plugin) in the theme's look, inside .ui-datatables. */
export function dataTablesSkin(): string[] {
  const W = ".ui-datatables :is(.dataTables_wrapper, .dt-container)";
  const TB = ".ui-datatables table.dataTable.dataTable";
  const SCROLL = `${W} :is(.dt-scroll, .dataTables_scroll)`;
  const head = `${TB} > thead > tr > :is(th, td)`;
  const body = `${TB} > tbody > tr > :is(td, th)`;
  const field = [
    "box-sizing: border-box;",
    "height: var(--ui-h-sm);",
    "margin: 0 .25rem;",
    "padding: 0 .625rem;",
    "font: inherit;",
    "font-size: var(--ui-fs-sm);",
    "color: var(--ui-text);",
    "background-color: var(--ui-field);",
    "border: max(1px, var(--ui-bw)) solid var(--ui-border);",
    "border-radius: var(--ui-radius);",
    "box-shadow: none;",
    "outline: none;",
  ];
  // Sort arrows: 1.x draws them on the th, 2.x on span.dt-column-order.
  const arrowsV1 = `${TB} > thead > tr > :is(th, td):is(.sorting, .sorting_asc, .sorting_desc)`;
  const arrowsV2 = `${TB} > thead > tr > :is(th, td) > span.dt-column-order`;
  const sortable = `${TB} > thead > tr > :is(th, td):is(.sorting, .sorting_asc, .sorting_desc, .dt-orderable-asc, .dt-orderable-desc, .dt-ordering-asc, .dt-ordering-desc)`;
  const control = `${TB}.dtr-inline.collapsed > tbody > tr > :is(td, th).dtr-control`;
  const open = `${TB}.dtr-inline.collapsed > tbody > tr:is(.parent, .dtr-expanded) > :is(td, th).dtr-control`;
  const plus = (minus: boolean) =>
    `background: linear-gradient(currentColor, currentColor) center / .5rem 1.5px no-repeat${minus ? "" : ", linear-gradient(currentColor, currentColor) center / 1.5px .5rem no-repeat"}, color-mix(in srgb, var(--ui-primary) 12%, transparent);`;
  // Only DataTables' own pages: with the class on <body>, Laravel's ->links() pagination must stay as it is.
  const P = `${W} .pagination .page-item .page-link`;
  // With the wrapper in front, so it beats DataTables' own "div.dt-container .dt-paging .dt-paging-button.current" whichever loads first.
  const plain = `${W} :is(.dataTables_paginate .paginate_button, .dt-paging .dt-paging-button)`;
  return [
    heading("DataTables", '<div class="ui-datatables"> around the table (or on <body> for every page). DataTables 1.x and 2.x, plain or Bootstrap 5, with Responsive.'),
    rule(W, ["color: var(--ui-text);"]),
    rule(`${W} :is(.dataTables_length, .dataTables_filter, .dataTables_info, .dt-length, .dt-search, .dt-info)`, ["font-size: var(--ui-fs-sm);", "color: var(--ui-muted);"]),
    rule(`${W} :is(.dataTables_length select, .dt-length select)`, [...field, "width: auto;", "display: inline-block;", "padding-right: 2rem;", "appearance: none;", "background-image: var(--ui-chevron-image);", "background-repeat: no-repeat;", "background-position: right .5rem center;", "background-size: 1em;"]),
    rule(`${W} :is(.dataTables_filter input, .dt-search input)`, [...field, "display: inline-block;", "width: 12rem;", "max-width: 100%;"]),
    rule(`${W} :is(.dataTables_length select, .dt-length select, .dataTables_filter input, .dt-search input):focus`, ["border-color: var(--ui-primary);", "background-color: var(--ui-bg);", "box-shadow: 0 0 0 calc(var(--ui-ring-width) + 1px) color-mix(in srgb, var(--ui-primary) 22%, transparent);"]),

    rule(TB, [
      "width: 100%;",
      "margin: .75rem 0 !important;",
      `font-size: calc(var(--ui-text-base) * .9375);`,
      "color: var(--ui-text);",
      "background-color: var(--ui-bg);",
      "border: var(--ui-bw) solid var(--ui-border) !important;",
      "border-collapse: separate !important;",
      "border-spacing: 0;",
      "border-radius: var(--ui-radius-card);",
    ]),
    rule(head, [
      "padding: .625rem 1rem;",
      "font-size: .875em;",
      "font-weight: 500;",
      "white-space: nowrap;",
      "color: var(--ui-muted);",
      "background-color: var(--ui-surface);",
      "border: 0;",
      "border-bottom: max(1px, var(--ui-bw)) solid var(--ui-border);",
      "box-shadow: none;",
    ]),
    rule(sortable, ["padding-right: 1.75rem;", "cursor: pointer;"]),
    rule(`${sortable}:hover`, ["color: var(--ui-text);"]),
    rule(`${head}:focus`, ["outline: none;"]),
    rule(`${head}:focus-visible`, ["box-shadow: inset 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(`${head}:first-child`, ["border-top-left-radius: calc(var(--ui-radius-card) - var(--ui-bw));"]),
    rule(`${head}:last-child`, ["border-top-right-radius: calc(var(--ui-radius-card) - var(--ui-bw));"]),
    rule(`${arrowsV1}::before,\n${arrowsV1}::after,\n${arrowsV2}::before,\n${arrowsV2}::after`, ["color: var(--ui-muted);", "opacity: .35;"]),
    rule(
      `${TB} > thead > tr > .sorting_asc::before,\n${TB} > thead > tr > .sorting_desc::after,\n${TB} > thead > tr > .dt-ordering-asc > span.dt-column-order::before,\n${TB} > thead > tr > .dt-ordering-desc > span.dt-column-order::after`,
      ["color: var(--ui-primary);", "opacity: 1;"],
    ),
    rule(body, [
      "padding: calc(.75rem * var(--ui-space)) 1rem;",
      "vertical-align: middle;",
      "color: inherit;",
      "background-color: transparent;",
      "border: 0;",
      "border-top: 1px solid var(--ui-border);",
      "box-shadow: none !important;",
    ]),
    rule(`${TB} > tbody > tr:first-child > :is(td, th)`, ["border-top: 0;"]),
    rule(`${TB} > tbody > tr:last-child > :is(td, th):first-child`, ["border-bottom-left-radius: calc(var(--ui-radius-card) - var(--ui-bw));"]),
    rule(`${TB} > tbody > tr:last-child > :is(td, th):last-child`, ["border-bottom-right-radius: calc(var(--ui-radius-card) - var(--ui-bw));"]),
    "/* Striped, hover and the Select extension's ticked rows, in the theme's colours. */",
    rule(`${TB}:is(.table-striped, .stripe, .display) > tbody > tr:is(.odd, :nth-child(odd of :not(.child)))`, ["background-color: color-mix(in srgb, var(--ui-text) 2.5%, transparent);"]),
    rule(`${TB}:is(.table-hover, .hover, .display) > tbody > tr:hover`, ["background-color: color-mix(in srgb, var(--ui-text) 4%, transparent);"]),
    rule(`${TB} > tbody > tr.selected`, ["background-color: color-mix(in srgb, var(--ui-primary) 10%, transparent);"]),
    rule(`${TB} > tbody > tr.selected > *`, ["color: var(--ui-text) !important;"]),
    rule(`${TB} > tfoot > tr > :is(th, td)`, ["padding: .625rem 1rem;", "border-top: max(1px, var(--ui-bw)) solid var(--ui-border);", "border-bottom: 0;", "box-shadow: none;"]),
    rule(`${TB} .dt-empty, ${TB} .dataTables_empty`, ["padding: 2.5rem 1rem;", "text-align: center;", "color: var(--ui-muted);"]),

    "/* scrollX / scrollY: DataTables splits the table in a header part and a body part; the box goes around both. */",
    rule(`${SCROLL}`, ["margin: .75rem 0;", "overflow: hidden;", "background-color: var(--ui-bg);", "border: var(--ui-bw) solid var(--ui-border);", "border-radius: var(--ui-radius-card);"]),
    rule(`${SCROLL} :is(.dt-scroll-head, .dt-scroll-body, .dt-scroll-foot, .dataTables_scrollHead, .dataTables_scrollBody, .dataTables_scrollFoot)`, ["border: 0 !important;"]),
    rule(`${SCROLL} table.dataTable.dataTable`, ["margin: 0 !important;", "border: 0 !important;", "border-radius: 0;"]),
    rule(`${SCROLL} table.dataTable.dataTable > * > tr > :is(th, td)`, ["border-radius: 0;"]),

    "/* Responsive: the open button, and the row with the folded columns. */",
    rule(control, ["position: relative;"]),
    rule(`${control}::before`, [
      "content: \"\" !important;",
      "display: inline-block;",
      "width: 1.125rem;",
      "height: 1.125rem;",
      "margin: 0 .5rem 0 0;",
      "vertical-align: -.2em;",
      "color: var(--ui-primary);",
      plus(false),
      "border: 0 !important;",
      "border-radius: 50%;",
      "box-shadow: none;",
    ]),
    rule(`${open}::before`, [plus(true)]),
    rule(`${TB} > tbody > tr.child > td.child`, ["padding: .375rem 1rem .875rem 2.625rem;", "background-color: var(--ui-bg);", "border-top: 0;"]),
    rule(`${TB} > tbody > tr.child ul.dtr-details`, ["display: grid;", "gap: .375rem;", "width: 100%;", "margin: 0;", "padding: 0;", "list-style: none;"]),
    rule(`${TB} > tbody > tr.child ul.dtr-details > li`, ["display: flex;", "flex-wrap: wrap;", "gap: .25rem 1rem;", "padding: 0;", "border: 0;"]),
    rule(`${TB} > tbody > tr.child span.dtr-title`, ["min-width: 6rem;", "font-weight: 500;", "color: var(--ui-muted);"]),

    "/* Pages: plain DataTables, and with Bootstrap 5. */",
    rule(`${W} :is(.dataTables_paginate, .dt-paging) :is(nav, span, .pagination)`, ["display: inline-flex;", "flex-wrap: wrap;", "gap: .25rem;", "margin: 0;"]),
    rule(`${plain},\n${P}`, [
      "box-sizing: border-box;",
      "display: inline-flex;",
      "align-items: center;",
      "justify-content: center;",
      "min-width: var(--ui-h-sm);",
      "height: var(--ui-h-sm);",
      "margin: 0;",
      "padding: 0 .55rem;",
      "font-size: var(--ui-fs-sm);",
      "font-weight: 500;",
      "line-height: 1;",
      "color: var(--ui-text) !important;",
      "text-decoration: none;",
      "background: none;",
      "border: 0;",
      "border-radius: var(--ui-radius) !important;",
      "box-shadow: none;",
      "cursor: pointer;",
      "transition: background-color var(--ui-fast) var(--ui-ease);",
    ]),
    rule(`${plain}:hover,\n${P}:hover`, ["color: var(--ui-text) !important;", "background: var(--ui-surface);", "border: 0;"]),
    rule(`${plain}:focus-visible,\n${P}:focus-visible`, ["outline: none;", "box-shadow: 0 0 0 var(--ui-ring-width) color-mix(in srgb, var(--ui-ring-color) 60%, transparent);"]),
    rule(`${plain}.current,\n${plain}.current:hover,\n${W} .pagination .page-item.active .page-link`, ["color: var(--ui-primary-on) !important;", "background: var(--ui-primary);", "border: 0;"]),
    rule(`${plain}.disabled,\n${plain}.disabled:hover,\n${W} .pagination .page-item.disabled .page-link`, ["color: var(--ui-text) !important;", "background: none;", "opacity: var(--ui-disabled);", "cursor: default;"]),
  ];
}

/** About how much the DataTables part adds to a ui.css. */
export const dataTablesSize = () => dataTablesSkin().join("\n\n").length;
