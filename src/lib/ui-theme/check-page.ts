/**
 * "Check my page": read a Blade or HTML page and say what ui.css and ui.js it needs, what the theme's
 * file is missing for it, and what is wrong in how the files are linked. Everything runs in the browser
 * on the text it is given. Nothing is uploaded.
 */
import { uiCss } from "./css";
import {
  COMPONENT_IDS,
  COMPONENT_NAME,
  SCRIPT_ATTRIBUTES,
  SCRIPT_MODULE_IDS,
  includedComponents,
  isComponentId,
  scriptFor,
  type ComponentId,
  type ScriptModuleId,
} from "./parts";
import { ALL_UTILITIES, UTILITY_GROUPS, type UiSettings, type UtilityGroup, type UtilityGroups } from "./settings";

export const MAX_PAGE_BYTES = 1_000_000;

const NO_UTILITIES = Object.fromEntries(UTILITY_GROUPS.map((g) => [g, false])) as UtilityGroups;
const UTILITY_LABEL: Record<UtilityGroup, string> = {
  colors: "the colour utilities",
  text: "the text size utilities",
  shape: "the corner and shadow utilities",
  screens: "the screen-size versions",
  states: "the hover and focus versions",
  gradients: "the gradient utilities",
};
/** What a utility group needs on with it: hover and focus versions are made from the colours, screen-size versions from text and shape. */
const UTILITY_SET: Record<UtilityGroup, UtilityGroup[]> = {
  colors: ["colors"],
  text: ["text"],
  shape: ["shape"],
  screens: ["text", "shape", "screens"],
  states: ["colors", "states"],
  gradients: ["gradients"],
};

const CLASS_TOKEN = /^(?:[a-z0-9]+:)*ui-[a-z0-9]+(?:-[a-z0-9%]+)*$/;

/** The ui- classes a page puts in class="…", class='…' and Blade's @class([…]). Names made with {{ }} are left out. */
export function pageClasses(source: string): string[] {
  const out = new Set<string>();
  const take = (value: string) => {
    for (const t of value.replace(/\{\{[\s\S]*?\}\}|\{!![\s\S]*?!!\}/g, " ").split(/\s+/)) if (CLASS_TOKEN.test(t)) out.add(t);
  };
  for (const m of source.matchAll(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) take(m[1] ?? m[2]);
  for (const m of source.matchAll(/@class\(\s*\[([\s\S]*?)\]\s*\)/g)) for (const q of m[1].matchAll(/(?:"([^"]*)"|'([^']*)')\s*(?:=>|,|$)/g)) take(q[1] ?? q[2]);
  return [...out];
}

/** The components a page uses by name: <x-pt.button>, <x-pt.data-table>… */
export function pageComponents(source: string): ComponentId[] {
  const found = new Set<string>();
  for (const m of source.matchAll(/<x-pt\.([a-z0-9-]+)/g)) if (isComponentId(m[1])) found.add(m[1]);
  return COMPONENT_IDS.filter((id) => found.has(id));
}

/** The classes a ui.css defines. Utility classes with a screen size or a state are written with an escaped colon. */
export function definedClasses(css: string): Set<string> {
  const out = new Set<string>();
  for (const m of css.matchAll(/\.((?:[a-z0-9]+\\:)*ui-(?:[a-z0-9]|-|\\%)+)/g)) out.add(m[1].replace(/\\:/g, ":").replace(/\\%/g, "%"));
  return out;
}

/** One thing that makes more classes work: a component, some utility groups, or the charts or DataTables look. */
interface Fix {
  id: string;
  label: string;
  provides: Set<string>;
  apply: (plan: Plan) => void;
}
interface Plan {
  components: Set<ComponentId>;
  utilities: Set<UtilityGroup>;
  charts: boolean;
  datatables: boolean;
}
const newPlan = (): Plan => ({ components: new Set(), utilities: new Set(), charts: false, datatables: false });

interface Providers {
  /** Classes of a file with every component left out and no utilities: always there. */
  nothing: Set<string>;
  everything: Set<string>;
  fixes: Fix[];
}
const cache = new Map<string, Providers>();

/** What each component, utility set and extra adds to a file. Made once per set of theme colours, since colour variants have the colours' names. */
function providers(s: UiSettings): Providers {
  const key = s.extraColors.map((c) => c.name).join(",");
  const hit = cache.get(key);
  if (hit) return hit;
  const base: UiSettings = { ...s, leaveOut: [], utilities: NO_UTILITIES, charts: true, datatables: true };
  const classes = (o: Partial<UiSettings>) => definedClasses(uiCss({ ...base, ...o }));
  const nothing = classes({ leaveOut: [...COMPONENT_IDS] });
  const minus = (a: Set<string>) => new Set([...a].filter((c) => !nothing.has(c)));
  const fixes: Fix[] = [];
  for (const id of COMPONENT_IDS) {
    fixes.push({ id: `c:${id}`, label: `Add ${COMPONENT_NAME[id]}`, provides: minus(classes({ leaveOut: COMPONENT_IDS.filter((x) => x !== id) })), apply: (p) => p.components.add(id) });
  }
  for (const g of UTILITY_GROUPS) {
    const on = { ...NO_UTILITIES, ...Object.fromEntries(UTILITY_SET[g].map((x) => [x, true])) } as UtilityGroups;
    fixes.push({ id: `u:${g}`, label: `Turn on ${UTILITY_LABEL[g]}`, provides: minus(classes({ leaveOut: [...COMPONENT_IDS], utilities: on })), apply: (p) => UTILITY_SET[g].forEach((x) => p.utilities.add(x)) });
  }
  const everything = classes({ utilities: { ...ALL_UTILITIES } });
  const chartsOff = classes({ charts: false });
  const tablesOff = classes({ datatables: false });
  const chartsOn = classes({});
  fixes.push({ id: "x:charts", label: "Turn on the chart styles", provides: new Set([...chartsOn].filter((c) => !chartsOff.has(c))), apply: (p) => (p.charts = true) });
  fixes.push({ id: "x:datatables", label: "Turn on the DataTables look", provides: new Set([...chartsOn].filter((c) => !tablesOff.has(c))), apply: (p) => (p.datatables = true) });
  const found = { nothing, everything, fixes };
  cache.set(key, found);
  return found;
}

/** The fewest fixes that give a page every class it uses, starting from the classes a file already has. */
function cover(want: Set<string>, have: Set<string>, fixes: Fix[], first: Fix[] = []): Fix[] {
  const missing = new Set([...want].filter((c) => !have.has(c)));
  const chosen: Fix[] = [];
  const take = (f: Fix) => {
    chosen.push(f);
    for (const c of f.provides) missing.delete(c);
  };
  first.forEach(take);
  while (missing.size) {
    let best: Fix | null = null;
    let most = 0;
    for (const f of fixes) {
      if (chosen.includes(f)) continue;
      let n = 0;
      for (const c of missing) if (f.provides.has(c)) n++;
      if (n > most) {
        best = f;
        most = n;
      }
    }
    if (!best) break;
    take(best);
  }
  return chosen;
}

const planOf = (fixes: Fix[]): Plan => {
  const p = newPlan();
  fixes.forEach((f) => f.apply(p));
  return p;
};

export interface PageReport {
  /** ui- classes the page uses. */
  classes: number;
  /** Components used by name (<x-pt.…>). */
  components: ComponentId[];
  /** Classes the theme's file already styles. */
  styled: number;
  /** Classes ui.css has but this theme's file leaves out, with what would bring each back. */
  missing: { name: string; fix: string }[];
  /** Classes no ui.css has: a typo, an old name or one of the page's own. */
  unknown: string[];
  /** What to add to the file so the page works, keeping everything that is there. */
  add: Plan;
  /** The components and options the page needs, and nothing else. */
  only: Plan;
  script: { needed: boolean; modules: ScriptModuleId[]; present: boolean | null };
  /** Problems with how the files are linked, in plain words. Empty for a part of a page. */
  setup: string[];
  /** The page is a whole document, so its <head> could be checked. */
  fullPage: boolean;
}

/** The ui.js a page needs, from its markup and the components it names. */
function scriptNeeds(source: string, used: ComponentId[]): { needed: boolean; modules: ScriptModuleId[] } {
  const modules = new Set<ScriptModuleId>();
  let needed = false;
  for (const [re, part] of SCRIPT_ATTRIBUTES) {
    if (!re.test(source)) continue;
    needed = true;
    if (part !== "core") modules.add(part);
  }
  const byName = scriptFor(COMPONENT_IDS.filter((id) => !used.includes(id)));
  if (byName.needed) needed = true;
  byName.modules.forEach((m) => modules.add(m));
  return { needed, modules: SCRIPT_MODULE_IDS.filter((m) => modules.has(m)) };
}

function setupProblems(source: string, usesUi: boolean, needsScript: boolean): string[] {
  const out: string[] = [];
  const bootstrapCss = /<link[^>]*bootstrap[^>]*\.css[^>]*>/i.exec(source);
  const uiCssLinks = [...source.matchAll(/<link[^>]*ui(?:\.min)?\.css[^>]*>/gi)];
  if (!bootstrapCss) out.push("Bootstrap's CSS isn't linked. ui.css works on top of Bootstrap, so link Bootstrap first.");
  if (usesUi && !uiCssLinks.length) out.push("ui.css isn't linked, so the ui- classes have no style.");
  if (bootstrapCss && uiCssLinks.length && uiCssLinks[0].index! < bootstrapCss.index) out.push("ui.css comes before Bootstrap. Put it after, so it can build on Bootstrap's look.");
  const plain = uiCssLinks.some((m) => /ui\.css/i.test(m[0]));
  const min = uiCssLinks.some((m) => /ui\.min\.css/i.test(m[0]));
  if (plain && min) out.push("Both ui.css and ui.min.css are linked. Keep one of them.");
  if (/data-bs-(?:toggle|dismiss|target)/i.test(source) && !/<script[^>]*bootstrap[^>]*>/i.test(source)) out.push("The page uses Bootstrap's script (data-bs-toggle…), but it isn't linked, so pop-ups, menus and accordions won't open.");
  if (needsScript && !/<script[^>]*ui(?:\.min)?\.js[^>]*>/i.test(source)) out.push("The page needs ui.js, but it isn't linked.");
  return out;
}

/** Check a page against the theme being made. */
export function checkPage(source: string, theme: UiSettings): PageReport {
  const used = pageClasses(source);
  const components = pageComponents(source);
  const p = providers(theme);
  const want = new Set(used.filter((c) => p.everything.has(c)));
  const unknown = used.filter((c) => !p.everything.has(c));

  // What the theme's file has now.
  const have = definedClasses(uiCss(theme));
  const addFixes = cover(want, have, p.fixes);
  const missing = [...want]
    .filter((c) => !have.has(c))
    .map((name) => ({ name, fix: addFixes.find((f) => f.provides.has(name))?.label ?? "Not in this theme's file" }));

  // The page and nothing else: start from a file with every component left out, and add what the page needs.
  const bare = definedClasses(uiCss({ ...theme, leaveOut: [...COMPONENT_IDS] }));
  const named = p.fixes.filter((f) => f.id.startsWith("c:") && components.includes(f.id.slice(2) as ComponentId));
  const onlyFixes = cover(want, new Set([...bare, ...named.flatMap((f) => [...f.provides])]), p.fixes, named);

  const fullPage = /<\/head>|<head[\s>]/i.test(source);
  const needs = scriptNeeds(source, components);
  return {
    classes: used.length,
    components,
    styled: [...want].filter((c) => have.has(c)).length,
    missing,
    unknown,
    add: planOf(addFixes),
    only: planOf(onlyFixes),
    script: { ...needs, present: fullPage ? /<script[^>]*ui(?:\.min)?\.js[^>]*>/i.test(source) : null },
    setup: fullPage ? setupProblems(source, used.length > 0, needs.needed) : [],
    fullPage,
  };
}

/**
 * The settings that make a file cover a page. "add" keeps everything the theme has and adds what is missing;
 * "only" keeps just the components the page needs (utilities already on stay on).
 */
export function settingsFor(theme: UiSettings, report: PageReport, mode: "add" | "only"): Pick<UiSettings, "leaveOut" | "utilities" | "charts" | "datatables"> {
  const plan = mode === "add" ? report.add : report.only;
  const utilities = { ...theme.utilities };
  for (const g of plan.utilities) utilities[g] = true;
  const keep = mode === "add" ? includedComponents(theme.leaveOut) : new Set<string>();
  for (const id of plan.components) keep.add(id);
  for (const id of report.components) keep.add(id);
  return {
    leaveOut: COMPONENT_IDS.filter((id) => !keep.has(id)),
    utilities,
    charts: theme.charts || plan.charts,
    datatables: theme.datatables || plan.datatables,
  };
}
