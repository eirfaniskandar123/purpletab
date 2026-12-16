/**
 * The components overview: a short description and a line drawing for each component.
 *
 * The drawings are SVG markup in a 160 × 100 box. Their classes (globals.css, under .pt-draw):
 * - l: a line, f: a surface with an outline, t: a bar standing for text
 * - a, af, as, ta: the same in the accent colour (outline, soft fill, solid, text)
 * - tw: text on a solid accent shape, dash: a dashed outline
 * - hi: the part that lifts when the card is hovered
 */

/** One short line for each component, for the overview cards. */
export const SUMMARIES: Record<string, string> = {
  button: "Five styles, three sizes, icons and loading.",
  "button-group": "Buttons joined into one row.",
  dropdown: "A button that opens a menu.",
  "dropdown-item": "One entry in a dropdown menu.",
  "confirm-delete": "Ask before deleting something.",
  modal: "A dialog over the page.",
  input: "A labelled field with hints and errors.",
  textarea: "A field for longer text.",
  select: "The browser's own dropdown, styled.",
  "select-menu": "A dropdown with search, dots and groups.",
  checkbox: "Tick one or more options.",
  switch: "Turn a setting on or off.",
  radio: "Pick one option from a few.",
  file: "Drop or choose files to upload.",
  range: "Pick a number by sliding.",
  search: "A search field with a clear button.",
  "colour-field": "Pick a colour and see its code.",
  "date-picker": "Pick a day or a range from a calendar.",
  "time-picker": "Type a time, or set it with counters.",
  card: "A box for related content.",
  badge: "A short status label.",
  table: "Rows and columns that work on phones.",
  "data-table": "Search, filters, sorting and bulk actions.",
  stat: "A number with its trend.",
  avatar: "A photo or initials in a circle.",
  details: "Labels and values, side by side.",
  "list-group": "A stacked list of rows.",
  accordion: "Sections that open and close.",
  "accordion-item": "One section of an accordion.",
  timeline: "Events in order, with dates.",
  progress: "How far along something is.",
  empty: "What to show when there's nothing yet.",
  icon: "Any Phosphor icon, by name.",
  "table-toolbar": "Search and filters above a table.",
  "filter-chips": "The active filters, each removable.",
  "bulk-actions": "Actions for the ticked rows.",
  "row-check": "A tick box for each row.",
  "column-picker": "Let people hide columns.",
  "row-actions": "A ⋯ menu at the end of a row.",
  person: "Avatar, name and email in a cell.",
  "table-footer": "Row count, rows per page and pages.",
  "line-chart": "Values over time, from a table.",
  "column-chart": "Compare values side by side.",
  "bar-chart": "Compare values with long labels.",
  "pie-chart": "One whole split into slices.",
  "segmented-bar": "Parts of a whole, in one bar.",
  "meter-list": "Ranked values with bars.",
  sparkline: "A tiny trend line.",
  navbar: "The bar across the top of the app.",
  "nav-link": "A link in a menu or sidebar.",
  sidebar: "Navigation down the side.",
  breadcrumb: "Where this page sits.",
  tabs: "Switch between views.",
  pagination: "Move between pages of results.",
  steps: "Progress through a form in steps.",
  alert: "A message in the page.",
  flash: "Laravel session messages, shown once.",
  toast: "A short message that goes away.",
  spinner: "Shows something is loading.",
  skeleton: "Grey shapes while content loads.",
  tooltip: "A hint on hover or focus.",
  layout: "Top bar, sidebar and content.",
  "page-header": "A page's title and actions.",
  "auth-layout": "A centred page for login and sign-up.",
  offcanvas: "A panel that slides in from the side.",
  divider: "A line between sections.",
};

const R = (x: number, y: number, w: number, h: number, r = 4, c = "f") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${c}"/>`;
const L = (x1: number, y1: number, x2: number, y2: number, c = "l") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`;
const C = (cx: number, cy: number, r: number, c = "f") => `<circle cx="${cx}" cy="${cy}" r="${r}" class="${c}"/>`;
const P = (d: string, c = "l") => `<path d="${d}" class="${c}"/>`;
const T = (x: number, y: number, w: number, c = "t") => L(x, y, x + w, y, c);
const HI = (s: string) => `<g class="hi">${s}</g>`;
const chev = (x: number, y: number, c = "l") => P(`M${x - 3} ${y - 1.5}l3 3 3-3`, c);
const rows = (x: number, y: number, w: number, n: number, gap = 12, c = "t") => Array.from({ length: n }, (_: unknown, i: number) => T(x, y + i * gap, w - (i % 2) * 14, c)).join("");
/** One line drawing per component, 160 × 100. Classes: see .pt-draw in globals.css. */
export const DRAWINGS: Record<string, string> = {
  button: R(30, 22, 100, 56, 10) + HI(R(48, 38, 64, 24, 7, "as") + T(62, 50, 36, "tw")),
  "button-group": R(20, 36, 40, 28, 0) + HI(R(60, 36, 40, 28, 0, "af") + T(70, 50, 20, "ta")) + R(100, 36, 40, 28, 0) + T(30, 50, 20) + T(110, 50, 20),
  dropdown: R(30, 10, 64, 22, 6) + T(38, 21, 34) + chev(84, 21) + HI(R(30, 38, 100, 54, 8) + R(36, 44, 88, 14, 4, "af") + T(44, 51, 40, "ta")) + T(44, 68, 50) + T(44, 81, 34),
  "dropdown-item": R(28, 14, 104, 72, 8) + T(44, 30, 50) + HI(R(34, 40, 92, 20, 5, "af") + C(46, 50, 4, "a") + T(56, 50, 48, "ta")) + T(44, 72, 40),
  "confirm-delete":
    R(26, 12, 108, 76, 10) +
    HI(C(80, 32, 9, "af") + L(80, 27, 80, 33, "a") + C(80, 36.5, 0.8, "as")) +
    T(52, 52, 56) +
    R(40, 64, 36, 16, 5) +
    HI(R(84, 64, 36, 16, 5, "as")) +
    T(48, 72, 20) +
    T(92, 72, 20, "tw"),
  modal: R(6, 6, 148, 88, 6, "l dash") + HI(R(32, 18, 96, 64, 9) + T(42, 32, 40) + P("M114 28l6 6m0-6-6 6", "a")) + rows(42, 46, 70, 2, 10) + R(94, 66, 26, 10, 4, "as"),
  input: T(32, 28, 34) + HI(R(30, 36, 100, 26, 6, "af")) + T(40, 49, 46) + L(92, 43, 92, 55, "a") + T(32, 76, 60),
  textarea: T(32, 18, 34) + HI(R(30, 26, 100, 58, 6, "af")) + rows(40, 40, 76, 3, 11) + P("M120 78l6-6m-2 8 4-4", "a"),
  select: T(32, 28, 34) + HI(R(30, 36, 100, 26, 6, "af")) + T(40, 49, 46) + chev(116, 49, "a"),
  "select-menu":
    R(30, 8, 100, 22, 6) + T(40, 19, 40) + chev(118, 19) + HI(R(30, 36, 100, 56, 8)) + R(36, 42, 88, 12, 4, "l") + HI(C(44, 66, 3.5, "as") + T(52, 66, 40, "ta")) + C(44, 80, 3.5) + T(52, 80, 30),
  checkbox: [26, 50, 74].map((y: number, i: number) => (i < 2 ? HI(R(46, y - 7, 14, 14, 3.5, "as") + P(`M49.5 ${y}l2.5 2.5 5-5`, "tw")) : R(46, y - 7, 14, 14, 3.5)) + T(70, y, 50 - i * 8)).join(""),
  switch: HI(R(44, 22, 40, 22, 11, "as") + C(73, 33, 8)) + T(94, 33, 30) + R(44, 58, 40, 22, 11) + C(55, 69, 8, "l") + T(94, 69, 24),
  radio: [26, 50, 74].map((y: number, i: number) => (i === 1 ? HI(C(53, y, 7, "a") + C(53, y, 3.5, "as")) : C(53, y, 7)) + T(68, y, 48 - i * 6)).join(""),
  file: HI(R(26, 14, 108, 72, 10, "af dash")) + P("M80 58V34m-9 9 9-9 9 9", "a") + T(58, 70, 44),
  range: L(24, 50, 136, 50, "t") + HI(L(24, 50, 92, 50, "ta") + C(92, 50, 8) + C(92, 50, 8, "a")) + T(24, 74, 14) + T(122, 74, 14),
  search: HI(R(24, 36, 112, 28, 14, "af") + C(42, 50, 6, "a") + L(46.5, 54.5, 50, 58, "a")) + T(58, 50, 48) + P("M122 46l8 8m0-8-8 8"),
  "colour-field": R(30, 36, 100, 28, 6) + HI(R(36, 41, 18, 18, 4, "as")) + T(62, 50, 44) + chev(118, 50),
  "date-picker":
    R(30, 6, 100, 20, 6) +
    T(40, 16, 46) +
    HI(R(30, 32, 100, 62, 8)) +
    [0, 1, 2]
      .map((row: number) => [0, 1, 2, 3, 4].map((col: number) => (row === 1 && col === 2 ? HI(R(48 + col * 14 - 5, 48 + row * 14 - 5, 10, 10, 3, "as")) : C(48 + col * 14, 48 + row * 14, 2))).join(""))
      .join("") +
    T(60, 86, 40),
  "time-picker":
    R(30, 8, 100, 20, 6) +
    T(40, 18, 30) +
    chev(118, 18) +
    HI(R(40, 34, 80, 58, 8)) +
    P("M64 42v6m-3-3h6") +
    P("M93 42v6m-3-3h6") +
    HI(R(54, 52, 20, 18, 4, "af") + T(59, 61, 10, "ta")) +
    C(80, 58, 1) +
    C(80, 64, 1) +
    R(86, 52, 20, 18, 4) +
    T(91, 61, 10) +
    T(61, 80, 6) +
    T(93, 80, 6),
  card: R(36, 8, 88, 84, 10) + HI(R(42, 14, 76, 34, 6, "af")) + T(48, 60, 50) + T(48, 72, 64) + T(48, 82, 40),
  badge: HI(R(20, 40, 38, 18, 9, "af") + T(28, 49, 22, "ta")) + R(64, 40, 36, 18, 9) + T(72, 49, 20) + R(106, 40, 34, 18, 9) + T(114, 49, 18),
  table:
    R(18, 14, 124, 72, 6) +
    HI(R(18, 14, 124, 16, 6, "af")) +
    [44, 58, 72].map((y: number) => L(18, y, 142, y)).join("") +
    L(58, 14, 58, 86) +
    L(100, 14, 100, 86) +
    T(26, 37, 22) +
    T(66, 37, 24) +
    T(108, 37, 22) +
    T(26, 51, 18) +
    T(66, 51, 26),
  "data-table":
    R(12, 10, 136, 82, 7) +
    R(18, 16, 56, 12, 4, "l") +
    R(118, 16, 24, 12, 4, "as") +
    L(12, 34, 148, 34) +
    [46, 60, 74]
      .map((y: number, i: number) =>
        i === 1 ? HI(R(13, y - 7, 134, 14, 0, "af") + R(20, y - 4, 8, 8, 2, "as") + T(36, y, 40, "ta") + T(106, y, 30, "ta")) : R(20, y - 4, 8, 8, 2) + T(36, y, 40) + T(106, y, 30),
      )
      .join("") +
    L(12, 82, 148, 82) +
    T(20, 87, 34),
  stat: R(28, 14, 104, 72, 10) + T(40, 30, 34) + L(40, 46, 82, 46, "t") + HI(P("M40 74l14-8 12 4 14-12 12 2 14-14", "a")) + T(98, 30, 20),
  avatar: C(56, 50, 20) + C(56, 44, 7, "l") + P("M43 64a14 14 0 0 1 26 0") + HI(C(84, 50, 20, "af") + T(76, 50, 16, "ta")) + C(112, 50, 20),
  details: [24, 44, 64, 84].map((y: number, i: number) => T(30, y, 30) + (i === 1 ? HI(T(76, y, 36, "ta")) : T(76, y, 54 - (i % 2) * 18)) + (i < 3 ? L(30, y + 10, 130, y + 10) : "")).join(""),
  "list-group":
    R(30, 12, 100, 76, 8) +
    [31, 50, 69].map((y: number, i: number) => (i === 1 ? HI(R(31, y - 9, 98, 18, 0, "af") + T(40, y, 50, "ta")) : T(40, y, 50 - i * 6)) + (i < 2 ? L(30, y + 9.5, 130, y + 9.5) : "")).join(""),
  accordion:
    R(28, 10, 104, 80, 8) +
    T(38, 22, 50) +
    chev(120, 22) +
    L(28, 32, 132, 32) +
    HI(T(38, 43, 50, "ta") + P("M117 44.5l3-3 3 3", "a")) +
    rows(38, 56, 70, 2, 10) +
    L(28, 76, 132, 76) +
    T(38, 84, 44) +
    chev(120, 84),
  "accordion-item": R(28, 22, 104, 60, 8) + HI(T(38, 36, 52, "ta") + P("M117 37.5l3-3 3 3", "a")) + rows(38, 52, 76, 3, 10),
  timeline:
    L(44, 14, 44, 86) + [20, 50, 80].map((y: number, i: number) => (i === 1 ? HI(C(44, y, 6, "as") + T(58, y - 4, 44, "ta")) : C(44, y, 5) + T(58, y - 4, 40)) + T(58, y + 5, 24 + i * 6)).join(""),
  progress: T(28, 34, 40) + T(116, 34, 16) + R(28, 46, 104, 12, 6) + HI(R(28, 46, 66, 12, 6, "as")) + T(28, 74, 60),
  empty: R(26, 10, 108, 80, 10, "l dash") + HI(C(80, 34, 11, "af") + P("M75 34h10M80 29v10", "a")) + T(58, 56, 44) + R(62, 66, 36, 14, 5, "as"),
  icon:
    [0, 1, 2, 3]
      .map((i: number) => {
        const x = 30 + i * 28;
        return i === 1 ? HI(R(x - 2, 30, 26, 26, 6, "af") + P(`M${x + 5} 43l4 4 8-8`, "a")) : R(x - 2, 30, 26, 26, 6) + C(x + 11, 43, 5, "l");
      })
      .join("") + T(30, 72, 100),
  "table-toolbar": R(14, 30, 132, 40, 8) + HI(R(22, 40, 54, 20, 6, "af") + C(32, 50, 4, "a")) + R(82, 40, 26, 20, 6) + T(88, 50, 12) + R(114, 40, 24, 20, 6, "as"),
  "filter-chips": HI(R(14, 40, 44, 20, 10, "af") + T(22, 50, 22, "ta") + P("M50 47l4 4m0-4-4 4", "a")) + R(62, 40, 44, 20, 10) + T(70, 50, 22) + T(114, 50, 30),
  "bulk-actions": HI(R(14, 34, 132, 32, 8, "af") + T(24, 50, 30, "ta")) + R(64, 41, 36, 18, 5) + T(70, 50, 22) + R(106, 41, 32, 18, 5, "as"),
  "row-check": [30, 50, 70]
    .map((y: number, i: number) => (i === 1 ? HI(R(24, y - 9, 112, 18, 4, "af") + R(30, y - 5, 10, 10, 2.5, "as") + T(50, y, 54, "ta")) : R(30, y - 5, 10, 10, 2.5) + T(50, y, 54)))
    .join(""),
  "column-picker":
    R(30, 8, 56, 20, 6) +
    T(38, 18, 26) +
    chev(76, 18) +
    HI(R(30, 34, 100, 58, 8)) +
    [48, 64, 80].map((y: number, i: number) => (i < 2 ? HI(R(40, y - 5, 10, 10, 2.5, "as")) : R(40, y - 5, 10, 10, 2.5)) + T(58, y, 50 - i * 8)).join(""),
  "row-actions":
    R(14, 14, 132, 16, 4) + T(22, 22, 70) + HI(C(128, 22, 1.4, "as") + C(133, 22, 1.4, "as") + C(123, 22, 1.4, "as") + R(86, 34, 60, 52, 7)) + T(96, 48, 34) + T(96, 62, 28) + T(96, 76, 36),
  person: HI(C(46, 50, 15, "af") + T(40, 50, 12, "ta")) + T(70, 44, 52) + T(70, 58, 64),
  "table-footer": L(12, 30, 148, 30) + T(16, 50, 46) + [0, 1, 2, 3].map((i: number) => (i === 1 ? HI(R(84 + i * 15, 42, 12, 16, 4, "as")) : R(84 + i * 15, 42, 12, 16, 4))).join(""),
  "line-chart":
    L(22, 84, 140, 84) +
    L(22, 16, 22, 84) +
    [36, 52, 68].map((y: number) => L(22, y, 140, y, "l dash")).join("") +
    P("M22 70l24-14 22 6 24-22 22 8 26-24") +
    HI(P("M22 76l24-6 22-12 24 4 22-16 26-4", "a") + C(140, 42, 3, "as")),
  "column-chart":
    L(18, 84, 142, 84) +
    [30, 48, 38, 60, 44]
      .map((h: number, i: number) => {
        const x = 28 + i * 23;
        return i === 3 ? HI(R(x, 84 - h, 14, h, 3, "as")) : R(x, 84 - h, 14, h, 3);
      })
      .join(""),
  "bar-chart":
    L(30, 14, 30, 86) +
    [96, 70, 54, 32]
      .map((w: number, i: number) => {
        const y = 20 + i * 17;
        return T(10, y + 6, 12) + (i === 0 ? HI(R(30, y, w, 12, 3, "as")) : R(30, y, w, 12, 3));
      })
      .join(""),
  "pie-chart": C(80, 50, 34) + L(80, 50, 50.6, 67) + HI(P("M80 50V16a34 34 0 0 1 29.4 51Z", "as")),
  "segmented-bar": HI(R(16, 40, 60, 18, 0, "as")) + R(76, 40, 38, 18, 0) + R(114, 40, 30, 18, 0, "l") + T(16, 74, 24) + T(76, 74, 20) + T(114, 74, 18),
  "meter-list": [24, 50, 76].map((y: number, i: number) => T(28, y - 7, 36) + R(28, y, 104, 7, 3.5) + (i === 0 ? HI(R(28, y, 86, 7, 3.5, "as")) : R(28, y, [0, 60, 34][i], 7, 3.5, "l"))).join(""),
  sparkline: T(26, 40, 42) + L(26, 54, 60, 54, "t") + HI(P("M76 64l10-8 9 4 10-12 9 3 12-16", "a") + C(126, 35, 2.6, "as")),
  navbar: R(8, 22, 144, 26, 6) + HI(C(22, 35, 6, "as")) + T(36, 35, 22) + T(70, 35, 18) + T(94, 35, 18) + C(138, 35, 6) + rows(16, 64, 90, 2, 12),
  "nav-link": R(28, 22, 104, 56, 8) + T(40, 36, 50) + HI(R(34, 44, 92, 16, 5, "af") + T(42, 52, 44, "ta")) + T(40, 70, 38),
  sidebar:
    R(8, 10, 144, 80, 6) + L(52, 10, 52, 90) + HI(R(14, 30, 32, 12, 4, "af")) + [22, 36, 50, 64].map((y: number, i: number) => T(18, y, 22, i === 1 ? "ta" : "t")).join("") + rows(62, 26, 76, 4, 14),
  breadcrumb: T(20, 50, 24) + P("M52 46l4 4-4 4") + T(64, 50, 28) + P("M100 46l4 4-4 4") + HI(T(112, 50, 30, "ta")),
  tabs: L(14, 44, 146, 44) + HI(T(20, 34, 28, "ta") + L(16, 44, 54, 44, "a")) + T(66, 34, 26) + T(106, 34, 28) + rows(20, 60, 110, 3, 11),
  pagination: [0, 1, 2, 3, 4].map((i: number) => (i === 2 ? HI(R(26 + i * 23, 38, 18, 22, 5, "as")) : R(26 + i * 23, 38, 18, 22, 5) + T(31 + i * 23, 49, 8))).join(""),
  steps: L(34, 40, 126, 40) + HI(C(34, 40, 8, "as") + C(80, 40, 8, "a")) + C(126, 40, 8) + T(24, 62, 20) + T(70, 62, 20, "ta") + T(116, 62, 20),
  alert: HI(R(14, 28, 132, 44, 8, "af") + C(30, 44, 6, "a") + L(30, 41, 30, 45, "a")) + T(44, 44, 64, "ta") + T(44, 58, 84),
  flash: R(14, 12, 132, 76, 6, "l dash") + HI(R(22, 20, 116, 22, 6, "af") + T(32, 31, 60, "ta")) + rows(24, 58, 100, 3, 11),
  toast: rows(16, 20, 90, 3, 11) + HI(R(68, 56, 80, 32, 8) + C(82, 72, 5, "as") + T(94, 68, 40) + T(94, 78, 28)),
  spinner: C(80, 50, 20, "l") + HI(P("M80 30a20 20 0 0 1 20 20", "a")),
  skeleton: C(36, 34, 12) + T(56, 30, 64) + T(56, 42, 44) + R(24, 56, 112, 30, 6) + HI(R(24, 56, 46, 30, 6, "af")),
  tooltip: HI(R(46, 18, 68, 24, 6, "as") + T(56, 30, 48, "tw") + P("M74 42l6 6 6-6", "as")) + R(54, 56, 52, 24, 7) + T(66, 68, 28),
  layout: R(8, 8, 144, 84, 6) + L(8, 24, 152, 24) + L(46, 24, 46, 92) + HI(C(18, 16, 4, "as") + R(54, 32, 90, 22, 5, "af")) + rows(14, 36, 24, 4, 12) + R(54, 60, 42, 26, 5) + R(102, 60, 42, 26, 5),
  "page-header": T(20, 24, 40) + T(20, 44, 70) + T(20, 56, 54) + HI(R(110, 34, 34, 18, 5, "as")) + R(72, 34, 34, 18, 5, "l") + L(16, 74, 144, 74),
  "auth-layout": R(8, 8, 144, 84, 6, "l dash") + HI(R(48, 16, 64, 68, 8) + C(80, 28, 5, "as")) + R(56, 40, 48, 10, 3, "l") + R(56, 54, 48, 10, 3, "l") + R(56, 68, 48, 10, 3, "as"),
  offcanvas: R(8, 10, 144, 80, 6, "l") + rows(16, 28, 60, 4, 14) + HI(R(96, 10, 56, 80, 6) + T(104, 24, 30, "ta")) + rows(104, 40, 38, 3, 12),
  divider: rows(20, 26, 120, 2, 11) + HI(L(20, 52, 140, 52, "a")) + rows(20, 68, 110, 2, 11),
};
