/**
 * ui.css versions follow semantic versioning, MAJOR.MINOR.PATCH, shown in each file's first line:
 * - MAJOR: a redesign that needs changes to your pages (1 was the old x-ui kit, the ui- layer is 2).
 * - MINOR: new components or classes. Nothing is removed or renamed, so older files keep working.
 * - PATCH: fixes.
 *
 * Code compares a whole number instead, the feature number: UI_VERSION here, --ui-version in ui.css
 * and uiEnhance.version in ui.js. It goes up by one with every MAJOR or MINOR release and stays the
 * same for a PATCH. Files people already have compare it (ui.js checks --ui-version >= 5), so it has
 * to stay a whole number. Until December 2026 it was also the version people saw: "version 1" to
 * "version 6" are 2.0.0 to 2.5.0.
 *
 * A new release: add it at the top of RELEASES, set UI_VERSION and UI_RELEASE to match, change the
 * first line of ui-script.js, and give new components `since: UI_VERSION`'s new value.
 */
export const UI_VERSION = 14;
/** The version people see. */
export const UI_RELEASE = "2.13.0";

export interface Release {
  /** The feature number (see above). */
  level: number;
  /** MAJOR.MINOR.PATCH */
  version: string;
  date: string;
  title: string;
  /** What changed; links point at the docs. */
  items: { text: string; href?: string; isNew?: boolean }[];
  /** "2.1 adds …": what an older file is missing. */
  adds?: string;
  /** Short labels for the "What's new" card: [label, note, href]. */
  highlights?: [string, string, string][];
}

export const RELEASES: Release[] = [
  {
    level: 14,
    version: "2.13.0",
    date: "December 2026",
    title: "Date picker and time picker",
    adds: "the date picker and the time picker, which also need the new ui.js",
    items: [
      { text: "Date picker: a calendar in your theme for one day, or a first and last day in one field, with two months side by side on wide screens. It's a date field underneath, so forms work as before.", href: "/components/date-picker", isNew: true },
      { text: "Time picker: type the hour and minute straight into the field, or set them with + and − counters. It follows the visitor's 12 or 24-hour clock.", href: "/components/time-picker", isNew: true },
      { text: "Download ui.css and ui.js again, and copy x-pt.date-picker and x-pt.time-picker." },
    ],
    highlights: [["Date picker", "One day or a range", "/components/date-picker"], ["Time picker", "Type it or count it", "/components/time-picker"]],
  },
  {
    level: 13,
    version: "2.12.0",
    date: "December 2026",
    title: "Pages for long charts, and a pie chart with a list",
    adds: "pages for long charts and the pie chart with a list, which also need the new ui.js",
    items: [
      { text: "A long chart now comes in pages, five rows at first, and visitors can pick 5, 10 or 20. It covers the table of every chart, the bars of a bar chart and the list of a pie chart. :paginate=\"false\" shows everything.", href: "/components/bar-chart#pages", isNew: true },
      { text: "The pie chart has a new design: a doughnut with the total in the middle and a list beside it, with an optional description under each name.", href: "/components/pie-chart#list", isNew: true },
      { text: "Download ui.css and ui.js again, and copy the new chart components. Pages are on by default, so a chart with more than five rows gets them as soon as you update." },
    ],
    highlights: [["Pie chart", "Doughnut with a list", "/components/pie-chart#list"], ["Charts", "Long ones come in pages", "/components/bar-chart#pages"]],
  },
  {
    level: 12,
    version: "2.11.0",
    date: "December 2026",
    title: "Tooltips on icon buttons",
    adds: "themed tooltips on buttons with only an icon",
    items: [
      { text: "A button with only an icon now shows its label as a tooltip in your theme's style, on hover and keyboard focus. Before, it was the browser's own hint, which took a second to appear.", href: "/components/button#icon-only", isNew: true },
      { text: "Download ui.css again and copy the new x-pt.button. If you use them, copy the new x-pt.row-actions, x-pt.navbar, x-pt.layout and x-pt.offcanvas too.", href: "/components/row-actions" },
    ],
    highlights: [["Icon buttons", "A tooltip in your theme", "/components/button#icon-only"]],
  },
  {
    level: 11,
    version: "2.10.0",
    date: "December 2026",
    title: "A colour for each bar, and arrows that turn",
    adds: "dropdown arrows that turn and a colour for each bar in charts, which also needs the new ui.js",
    items: [
      { text: "The arrow on a dropdown menu and a select menu now turns when it opens, and turns back when it closes. For the dropdown menu, copy the new x-pt.dropdown too.", href: "/components/dropdown" },
      { text: "Give each bar its own colour with the colors option, like green for Paid and red for Overdue.", href: "/components/bar-chart", isNew: true },
      { text: "A column chart with one series can colour single columns too. Copy the new x-pt.bar-chart or x-pt.column-chart, and download ui.js again.", href: "/components/column-chart", isNew: true },
    ],
    highlights: [["Bar and column chart", "A colour for each bar", "/components/bar-chart"], ["Dropdown menu", "The arrow turns", "/components/dropdown"]],
  },
  {
    level: 10,
    version: "2.9.0",
    date: "December 2026",
    title: "Phosphor icons",
    adds: "the Phosphor icons in the components",
    items: [
      { text: "The icons in the components are now Phosphor, a set of 1,512 icons in six weights. ui.css and ui.js are the same, apart from their version number.", href: "/components/icon" },
      { text: "Copy the new components, and download ui-icons.min.svg again from the Icons page. Pages that call an icon by its old name, like trash-2 or circle-check, keep working.", href: "/icons", isNew: true },
    ],
    highlights: [["Icon", "Phosphor, in six weights", "/components/icon"]],
  },
  {
    level: 9,
    version: "2.8.0",
    date: "December 2026",
    title: "Pie chart",
    adds: "the pie chart, which also needs the new ui.js",
    items: [{ text: "A new pie chart splits one whole into slices. Download ui.js again to use it.", href: "/components/pie-chart" }],
    highlights: [["Pie chart", "One whole in slices", "/components/pie-chart"]],
  },
  {
    level: 8,
    version: "2.7.1",
    date: "December 2026",
    title: "Rows per page in a select menu",
    items: [
      { text: "Rows per page under a table now opens a select menu in your theme, not the browser's own list. Copy the new x-pt.table-footer, and download ui.css and ui.js again.", href: "/components/table-footer" },
    ],
    highlights: [["Table footer", "Rows per page menu", "/components/table-footer"]],
  },
  {
    level: 8,
    version: "2.7.0",
    date: "December 2026",
    title: "A tooltip you can shape",
    adds: "the tooltip's arrow, positions, sizes and colours",
    items: [
      { text: "Every tooltip now has an arrow and slides into place. A long hint wraps onto more lines.", href: "/components/tooltip" },
      { text: "Put the hint on any side with the placement option, and line it up with align.", href: "/components/tooltip", isNew: true },
      { text: "Three text sizes, any theme colour or your own, and a choice of transition. Copy the new x-pt.tooltip to use them.", href: "/components/tooltip", isNew: true },
    ],
    highlights: [["Tooltip", "Arrow, colours and sizes", "/components/tooltip"]],
  },
  {
    level: 7,
    version: "2.6.0",
    date: "December 2026",
    title: "A quieter data table",
    adds: "the data table's new styles",
    items: [
      { text: "The data table is easier to scan. Its search box, buttons and text are smaller, and its rows are tighter.", href: "/components/data-table" },
      { text: "Its pages are small square buttons, with arrows for Previous and Next." },
      { text: "A compact option on the data table, for even tighter rows. Copy the new x-pt.data-table to use it.", href: "/components/data-table", isNew: true },
      { text: "Two cell classes: ui-cell-id for order numbers and codes, and ui-cell-muted for a less important column.", isNew: true },
      { text: "The Orders example on the docs works now. You can search, sort, change pages and try each phone layout.", href: "/components/data-table" },
    ],
    highlights: [["Data table", "Quieter look, compact rows", "/components/data-table"]],
  },
  {
    level: 6,
    version: "2.5.0",
    date: "December 2026",
    title: "Data table",
    adds: "the data table and its parts",
    items: [
      { text: "Data table, an admin table with search, filters, sorting and bulk actions. It works with Laravel's paginator, and its rows become cards on phones.", href: "/components/data-table", isNew: true },
      { text: "Eight table parts that also work on their own, like the table toolbar and filter chips.", href: "/components/table-toolbar", isNew: true },
      { text: "Small tables can search and sort in the browser, with no page load.", href: "/components/data-table#client" },
      { text: "Pagination can leave out its Showing line, with info=\"false\"." },
      { text: "ui.js 2.5.0 adds select all, the column picker and the bulk bar's count, for the data table." },
    ],
    highlights: [
      ["Data table", "Search, filters, bulk actions", "/components/data-table"],
      ["Table parts", "Toolbar, chips, footer …", "/components/table-toolbar"],
    ],
  },
  {
    level: 5,
    version: "2.4.0",
    date: "December 2026",
    title: "Tables on phones, and DataTables",
    adds: "tables on phones, compact rows and the DataTables look",
    items: [
      { text: "Tables on phones. Each row can become a card, scroll with its first column in place, or fold its less important columns away.", href: "/components/table#cards", isNew: true },
      { text: "This goes by the table's own width, so a table in a narrow card changes too.", href: "/components/table#cards" },
      { text: "Compact rows, a header that stays in view, and a look for ticked rows.", href: "/components/table#compact", isNew: true },
      { text: "Pages that use DataTables, the jQuery plugin, get your theme's look without changing their code.", href: "/components/datatables", isNew: true },
      { text: "On phones, pagination shows Page 2 of 10 instead of every number.", href: "/components/pagination" },
      { text: "Theme Builder can leave the DataTables look out of ui.css." },
      { text: "ui.js 2.4.0 writes the column names for cards, and adds the fewer-columns button." },
    ],
    highlights: [
      ["Tables on phones", "Cards, scroll, fewer columns", "/components/table#cards"],
      ["DataTables", "Your tables, in your theme", "/components/datatables"],
    ],
  },
  {
    level: 4,
    version: "2.3.0",
    date: "December 2026",
    title: "Gradients",
    adds: "the gradients",
    items: [
      { text: "Your theme gradient in one class, for backgrounds or text.", href: "/components/utilities/gradients", isNew: true },
      { text: "Building blocks for any other gradient: ui-bg-linear-to-r ui-from-primary ui-to-info.", href: "/components/utilities/gradients", isNew: true },
      { text: "Colours blend in OKLab where the browser can, so blue to yellow doesn't turn grey in the middle." },
      { text: "Theme Builder sets the theme gradient in the Colours step." },
    ],
    highlights: [
      ["Gradients", "ui-bg-gradient, ui-text-gradient", "/components/utilities/gradients"],
      ["Building blocks", "ui-bg-linear-to-r ui-from-…", "/components/utilities/gradients"],
    ],
  },
  {
    level: 3,
    version: "2.2.0",
    date: "December 2026",
    title: "Charts, and ui.js",
    adds: "the charts",
    items: [
      { text: "Line, column and bar charts, drawn from a plain table, with tooltips and keyboard support.", href: "/components/line-chart", isNew: true },
      { text: "Segmented bar and meter list, with no script.", href: "/components/segmented-bar", isNew: true },
      { text: "Sparkline, and a trend line on the Stat card.", href: "/components/sparkline", isNew: true },
      { text: "Eight chart colours that stay easy to tell apart, also for colour-blind people." },
      { text: "ui.js, one script for every component that needs one. Add it once, beside ui.css." },
      { text: "Theme Builder can leave the charts out of ui.css." },
    ],
    highlights: [
      ["Charts", "Line, column, bar", "/components/line-chart"],
      ["Segmented bar", "Instead of a pie", "/components/segmented-bar"],
      ["ui.js", "One script for all", "/components/whats-new#ui-js"],
    ],
  },
  {
    level: 2,
    version: "2.1.0",
    date: "December 2026",
    title: "Select menu, Colour field and utilities",
    adds: "the Select menu, the Colour field and the utility classes",
    items: [
      { text: "Select menu, a dropdown with search, colour dots and groups.", href: "/components/select-menu", isNew: true },
      { text: "Colour field, a swatch with its hex code and your theme's colours.", href: "/components/colour-field", isNew: true },
      { text: "Utility classes for colours in every shade, text sizes, corners and shadows, with screen-size and hover versions.", href: "/components/utilities", isNew: true },
      { text: "Theme Builder lets you choose which utilities go in ui.css." },
    ],
    highlights: [
      ["Select menu", "Search, dots, groups", "/components/select-menu"],
      ["Colour field", "Swatch and hex code", "/components/colour-field"],
      ["Utilities", "Shades, text, corners, md:", "/components/utilities"],
    ],
  },
  {
    level: 1,
    version: "2.0.0",
    date: "2 December 2026",
    title: "First release",
    items: [{ text: "46 components for Bootstrap, as Blade and HTML." }, { text: "Your own colours and fonts came later in 2.0, and need no new file." }],
  },
];

/** -1, 0 or 1, comparing two MAJOR.MINOR.PATCH versions. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0) ? -1 : 1;
  return 0;
}

/** The version people see for a feature number, without a ".0" patch: 6 → "2.5". */
export function versionName(level: number): string {
  const first = RELEASES.filter((r) => r.level === level).at(-1);
  return first ? first.version.replace(/\.0$/, "") : String(level);
}

/**
 * The feature number of the ui.css a file is. It reads --ui-version first, then the first line
 * ("· version 2.5.0 ·", or "· version 6 ·" before December 2026). A file from before versions is 1.
 */
export function readVersion(css: string): number {
  const head = css.slice(0, 40_000);
  const ok = (n: number) => (Number.isFinite(n) && n >= 1 && n < 1000 ? n : 1);
  const level = head.match(/--ui-version:\s*(\d+)\s*;/)?.[1];
  if (level) return ok(Number(level));
  const semver = head.match(/^\/\*! ui\.css[^\n]*· version (\d+\.\d+\.\d+) ·/)?.[1];
  if (semver) return RELEASES.find((r) => compareVersions(r.version, semver) <= 0)?.level ?? 1;
  const old = head.match(/^\/\*! ui\.css[^\n]*· version (\d+) ·/)?.[1];
  return old ? ok(Number(old)) : 1;
}
