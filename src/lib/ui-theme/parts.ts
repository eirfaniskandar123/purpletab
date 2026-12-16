/**
 * Which part of ui.css and ui.js each component needs. This is what lets Theme Builder leave out the
 * components a project doesn't use. It holds only names (no component code), so ui.css can be built
 * anywhere. Tests check it against the real components and the real CSS.
 */

export const SCRIPT_MODULE_IDS = ["uiCharts", "uiTables", "uiDataTables"] as const;
export type ScriptModuleId = (typeof SCRIPT_MODULE_IDS)[number];

/** Every component id, in the order the library lists them (a test compares this with the library). */
export const COMPONENT_IDS = [
  "button", "button-group", "dropdown", "dropdown-item", "confirm-delete", "modal",
  "input", "textarea", "select", "select-menu", "checkbox", "switch", "radio", "file", "range", "search", "colour-field", "date-picker", "time-picker",
  "card", "badge", "table", "data-table", "stat", "avatar", "details", "list-group", "accordion", "accordion-item", "timeline", "progress", "empty", "icon",
  "table-toolbar", "filter-chips", "bulk-actions", "row-check", "column-picker", "row-actions", "person", "table-footer",
  "line-chart", "column-chart", "bar-chart", "pie-chart", "segmented-bar", "meter-list", "sparkline",
  "navbar", "nav-link", "sidebar", "breadcrumb", "tabs", "pagination", "steps",
  "alert", "flash", "toast", "spinner", "skeleton", "tooltip",
  "layout", "page-header", "auth-layout", "offcanvas", "divider",
] as const;
export type ComponentId = (typeof COMPONENT_IDS)[number];

/** The components each one is built from: ticking a component brings these along. */
export const COMPONENT_USES: Record<ComponentId, readonly ComponentId[]> = {
  button: ["icon"],
  "button-group": ["button"],
  dropdown: ["button", "dropdown-item"],
  "dropdown-item": ["icon"],
  "confirm-delete": ["button", "modal"],
  modal: ["button"],
  input: [],
  textarea: [],
  select: [],
  "select-menu": [],
  checkbox: [],
  switch: [],
  radio: [],
  file: [],
  range: [],
  search: ["button", "icon"],
  "colour-field": [],
  "date-picker": [],
  "time-picker": [],
  card: [],
  badge: [],
  table: ["icon"],
  "data-table": ["table-toolbar", "column-picker", "filter-chips", "bulk-actions", "row-check", "table-footer", "person", "row-actions", "pagination", "icon"],
  stat: ["icon", "sparkline"],
  avatar: [],
  details: [],
  "list-group": [],
  accordion: ["accordion-item"],
  "accordion-item": ["icon"],
  timeline: [],
  progress: [],
  empty: ["icon"],
  icon: [],
  "table-toolbar": ["column-picker", "icon"],
  "filter-chips": ["icon"],
  "bulk-actions": [],
  "row-check": [],
  "column-picker": ["icon"],
  "row-actions": ["icon"],
  person: [],
  "table-footer": ["pagination", "icon"],
  "line-chart": [],
  "column-chart": [],
  "bar-chart": [],
  "pie-chart": [],
  "segmented-bar": [],
  "meter-list": [],
  sparkline: [],
  navbar: ["button", "nav-link"],
  "nav-link": ["icon"],
  sidebar: ["nav-link"],
  breadcrumb: [],
  tabs: [],
  pagination: ["icon"],
  steps: ["icon"],
  alert: ["icon", "button"],
  flash: ["alert"],
  toast: ["icon", "button"],
  spinner: [],
  skeleton: [],
  tooltip: ["button"],
  layout: ["navbar", "button", "flash"],
  "page-header": ["button"],
  "auth-layout": ["flash"],
  offcanvas: ["button"],
  divider: [],
};

/**
 * Components whose styles a component also relies on, beyond the ones it is built from. For example the
 * table toolbar writes ui-btn classes itself instead of using the button component. A test finds these
 * by checking every component's own file against a ui.css that has only that component.
 */
export const COMPONENT_STYLES: Partial<Record<ComponentId, readonly ComponentId[]>> = {
  stat: ["card"],
  "table-toolbar": ["button"],
  "bulk-actions": ["button"],
  "column-picker": ["button"],
  "row-actions": ["button"],
  // Rows per page is a select menu.
  "table-footer": ["select-menu"],
  // A long chart gets pages: the page buttons, and the select menu for rows per page.
  "line-chart": ["table", "pagination", "select-menu"],
  "column-chart": ["table", "pagination", "select-menu"],
  "bar-chart": ["table", "pagination", "select-menu"],
  "pie-chart": ["table", "pagination", "select-menu"],
  "auth-layout": ["card"],
};

/**
 * Parts a component only uses when asked to (a stat card draws a sparkline only when it is given one), so
 * leaving them out doesn't bring them back.
 */
const OPTIONAL_USES: Partial<Record<ComponentId, readonly ComponentId[]>> = { stat: ["sparkline"] };

const KNOWN = new Set<string>(COMPONENT_IDS);
export const isComponentId = (id: unknown): id is ComponentId => typeof id === "string" && KNOWN.has(id);

/**
 * The components a file has when `leaveOut` is left out: every other one, and whatever those are built
 * from. A component someone unticked stays when another one they kept needs it.
 */
export function includedComponents(leaveOut: readonly string[], withStyles = true): Set<string> {
  const out = new Set<string>();
  const add = (id: ComponentId) => {
    if (out.has(id)) return;
    out.add(id);
    for (const u of COMPONENT_USES[id]) if (!OPTIONAL_USES[id]?.includes(u)) add(u);
    if (withStyles) for (const u of COMPONENT_STYLES[id] ?? []) add(u);
  };
  const left = new Set(leaveOut);
  for (const id of COMPONENT_IDS) if (!left.has(id)) add(id);
  return out;
}

/**
 * The sections of ui.css that belong to components, by the title of their heading comment. A section is
 * kept when any of its components is kept. A section that isn't listed here (colours, text, shape,
 * helpers, utilities…) is always kept.
 */
export const SECTION_COMPONENTS: Record<string, readonly ComponentId[]> = {
  Button: ["button"],
  Card: ["card"],
  Badge: ["badge"],
  Alert: ["alert"],
  "Form fields": ["input", "textarea", "select", "select-menu", "checkbox", "switch", "radio", "file", "range", "search", "colour-field", "date-picker", "time-picker"],
  "Select menu": ["select-menu"],
  "Colour field": ["colour-field"],
  "Date picker": ["date-picker"],
  "Time picker": ["time-picker"],
  "Checkbox, radio and switch": ["checkbox", "switch", "radio", "row-check", "column-picker"],
  Progress: ["progress"],
  "Icon and spinner": ["icon", "spinner"],
  "Button group": ["button-group"],
  Menu: ["dropdown", "dropdown-item", "table-toolbar", "row-actions", "column-picker"],
  "Pop-up and side panel": ["modal", "confirm-delete", "offcanvas"],
  Toast: ["toast"],
  // Buttons with only an icon show their label as a tooltip.
  Tooltip: ["tooltip", "button", "row-actions"],
  Accordion: ["accordion", "accordion-item"],
  Table: ["table", "data-table"],
  Pagination: ["pagination", "table-footer"],
  Breadcrumb: ["breadcrumb"],
  Tabs: ["tabs"],
  "Top bar, sidebar and nav links": ["navbar", "nav-link", "sidebar"],
  Steps: ["steps"],
  "Page header, stat, details, list, timeline, empty state": ["page-header", "stat", "details", "list-group", "timeline", "empty"],
  Avatar: ["avatar", "person"],
  "Loading placeholder": ["skeleton"],
  "File, range and search fields": ["file", "range", "search"],
  "Divider and page layouts": ["layout", "auth-layout", "divider"],
  "Table: more": ["table", "data-table"],
  "Pagination on phones": ["pagination", "table-footer"],
  "Data table": ["data-table", "table-toolbar", "filter-chips", "bulk-actions", "row-check", "column-picker", "row-actions", "person", "table-footer"],
  "Table cells": ["table", "data-table", "person", "row-check", "row-actions"],
  Charts: ["line-chart", "column-chart", "bar-chart", "pie-chart", "segmented-bar", "meter-list", "sparkline"],
  "Segmented bar": ["segmented-bar"],
  "Meter list": ["meter-list"],
  Sparkline: ["sparkline"],
  "Screen sizes": ["button", "details", "pagination", "table-footer"],
  "Tables on phones": ["table", "data-table"],
};

/** The chart components: with none of them, the chart colours are left out too. */
export const CHART_COMPONENTS: readonly ComponentId[] = ["line-chart", "column-chart", "bar-chart", "pie-chart", "segmented-bar", "meter-list", "sparkline"];

/**
 * The colour variants (ui-btn-success, ui-badge-danger…) are written once for several components. This
 * says which component each class prefix belongs to, so a left-out component's variants go too.
 */
export const TONE_PREFIX: readonly [prefix: string, component: ComponentId][] = [
  ["btn", "button"],
  ["badge", "badge"],
  ["alert", "alert"],
  ["progress", "progress"],
  ["avatar", "avatar"],
  ["toast", "toast"],
  ["timeline-dot", "timeline"],
];

/** The title of a heading comment (the first line of a block, like "/* Card ---- "), or null when the block isn't one. */
export function headingTitle(block: string): string | null {
  const m = /^\/\* (.+?) -{3,}/.exec(block);
  return m ? m[1] : null;
}

/**
 * Drop the sections of `blocks` that belong only to left-out components. A section runs from its heading
 * comment to the next one; blocks before the first heading are kept.
 */
export function dropSections(blocks: readonly string[], included: ReadonlySet<string>): string[] {
  const out: string[] = [];
  let keep = true;
  for (const b of blocks) {
    const title = headingTitle(b);
    if (title !== null) {
      const of = SECTION_COMPONENTS[title];
      keep = !of || of.some((id) => included.has(id));
    }
    if (keep) out.push(b);
  }
  return out;
}

/** What each component needs from ui.js: its core (select menu, colour field), and the modules. */
export const SCRIPT_NEEDS: Partial<Record<ComponentId, readonly ("core" | ScriptModuleId)[]>> = {
  "select-menu": ["core"],
  "colour-field": ["core"],
  "date-picker": ["core"],
  "time-picker": ["core"],
  table: ["uiTables"],
  "data-table": ["core", "uiDataTables", "uiTables"],
  "table-toolbar": ["uiDataTables"],
  "bulk-actions": ["uiDataTables"],
  "row-check": ["uiDataTables"],
  "column-picker": ["uiDataTables"],
  "row-actions": ["uiDataTables"],
  "table-footer": ["core", "uiDataTables"],
  "line-chart": ["core", "uiCharts"],
  "column-chart": ["core", "uiCharts"],
  "bar-chart": ["core", "uiCharts"],
  "pie-chart": ["core", "uiCharts"],
  sparkline: ["uiCharts"],
};

/** The ui.js a file needs: whether any, and which modules. Only the components that are really used count, not ones that only lend their styles. */
export function scriptFor(leaveOut: readonly string[]): { needed: boolean; modules: ScriptModuleId[] } {
  const modules = new Set<ScriptModuleId>();
  let needed = false;
  for (const id of includedComponents(leaveOut, false)) {
    for (const n of SCRIPT_NEEDS[id as ComponentId] ?? []) {
      needed = true;
      if (n !== "core") modules.add(n);
    }
  }
  return { needed, modules: SCRIPT_MODULE_IDS.filter((m) => modules.has(m)) };
}

/** The library's groups, with their components in order (a test compares this with the library). */
export const COMPONENT_GROUPS: readonly { id: string; label: string; ids: readonly ComponentId[] }[] = [
  { id: "actions", label: "Actions", ids: ["button", "button-group", "dropdown", "dropdown-item", "confirm-delete", "modal"] },
  { id: "forms", label: "Form inputs", ids: ["input", "textarea", "select", "select-menu", "checkbox", "switch", "radio", "file", "range", "search", "colour-field", "date-picker", "time-picker"] },
  { id: "display", label: "Data display", ids: ["card", "badge", "table", "data-table", "stat", "avatar", "details", "list-group", "accordion", "accordion-item", "timeline", "progress", "empty", "icon"] },
  { id: "tables", label: "Table parts", ids: ["table-toolbar", "filter-chips", "bulk-actions", "row-check", "column-picker", "row-actions", "person", "table-footer"] },
  { id: "charts", label: "Charts", ids: ["line-chart", "column-chart", "bar-chart", "pie-chart", "segmented-bar", "meter-list", "sparkline"] },
  { id: "navigation", label: "Navigation", ids: ["navbar", "nav-link", "sidebar", "breadcrumb", "tabs", "pagination", "steps"] },
  { id: "feedback", label: "Feedback", ids: ["alert", "flash", "toast", "spinner", "skeleton", "tooltip"] },
  { id: "layout", label: "Layout", ids: ["layout", "page-header", "auth-layout", "offcanvas", "divider"] },
];

/** The name of each component, as the library shows it. */
export const COMPONENT_NAME: Record<ComponentId, string> = {
  button: "Button",
  "button-group": "Button group",
  dropdown: "Dropdown menu",
  "dropdown-item": "Dropdown item",
  "confirm-delete": "Confirm delete",
  modal: "Pop-up (modal)",
  input: "Text field",
  textarea: "Text area",
  select: "Dropdown",
  "select-menu": "Select menu",
  checkbox: "Checkbox",
  switch: "Switch",
  radio: "Radio group",
  file: "File upload",
  range: "Range slider",
  search: "Search box",
  "colour-field": "Colour field",
  "date-picker": "Date picker",
  "time-picker": "Time picker",
  card: "Card",
  badge: "Badge",
  table: "Table",
  "data-table": "Data table",
  stat: "Stat card",
  avatar: "Avatar",
  details: "Details list",
  "list-group": "List group",
  accordion: "Accordion",
  "accordion-item": "Accordion item",
  timeline: "Timeline",
  progress: "Progress bar",
  empty: "Empty state",
  icon: "Icon",
  "table-toolbar": "Table toolbar",
  "filter-chips": "Filter chips",
  "bulk-actions": "Bulk actions",
  "row-check": "Row tick box",
  "column-picker": "Column picker",
  "row-actions": "Row menu",
  person: "Person cell",
  "table-footer": "Table footer",
  "line-chart": "Line chart",
  "column-chart": "Column chart",
  "bar-chart": "Bar chart",
  "pie-chart": "Pie chart",
  "segmented-bar": "Segmented bar",
  "meter-list": "Meter list",
  sparkline: "Sparkline",
  navbar: "Top bar",
  "nav-link": "Nav link",
  sidebar: "Sidebar",
  breadcrumb: "Breadcrumb",
  tabs: "Tabs",
  pagination: "Pagination",
  steps: "Steps",
  alert: "Alert",
  flash: "Flash messages",
  toast: "Toast",
  spinner: "Spinner",
  skeleton: "Loading placeholder",
  tooltip: "Tooltip",
  layout: "Page layout",
  "page-header": "Page header",
  "auth-layout": "Login page layout",
  offcanvas: "Side panel",
  divider: "Divider",
};

/**
 * What ui.js looks for in a page's markup, and the part of ui.js that answers it. A page with one of these
 * attributes needs that part (the core is the select menu and the colour field).
 */
export const SCRIPT_ATTRIBUTES: readonly (readonly [RegExp, "core" | ScriptModuleId])[] = [
  [/data-ui-(?:chart|sparkline)\b/, "uiCharts"],
  [/data-ui-mobile\b/, "uiTables"],
  [/data-ui-(?:dt|toolbar|menu|columns?|bulk(?:-count|-clear)?|search|sort|select-all|autosubmit)\b/, "uiDataTables"],
  [/data-ui-colour\b/, "core"],
  [/<select[^>]*data-ui-select/, "core"],
];

/** What each ui.js module is for, in words a person would use. The core is select menus and colour fields. */
export const SCRIPT_MODULE_LABEL: Record<ScriptModuleId, string> = {
  uiCharts: "charts",
  uiTables: "tables on phones",
  uiDataTables: "data tables",
};
