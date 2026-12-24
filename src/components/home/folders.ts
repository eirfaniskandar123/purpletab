import type { LucideIcon } from "lucide-react";
import { AI_HREF, AI_ICON, AI_TOOLS } from "@/tools/ai-tools";
import { openWith } from "@/tools/open-with";
import type { ToolDef } from "@/tools/registry";
import { barSections, hasPage, inSentence, liveItemsOf, moreSections, popularOf, type Section } from "@/tools/sections";

/** A folder on the homepage: one for each section, and one for the AI tools. */
export interface Folder {
  id: string;
  name: string;
  title: string;
  href: string;
  icon: LucideIcon;
  /** Two lines at most on the front of the folder. */
  line: string;
  count: number;
  /** "All 26 image tools" */
  all: string;
  /** The tools on the sheet, most used first. */
  top: { name: string; href: string; icon: LucideIcon }[];
}

/** From here up the folders stand side by side in the drawer. Below it they're stacked, and a tap opens one. */
export const WIDE = "(min-width: 1180px)";

/** Tools on a sheet. Low screens show the first five. */
export const ON_SHEET = 7;

/** The colour of a section: its papers, and the page while its folder is open. The one people know from that kind of file, where there is one. */
export const KIND: Record<string, string> = {
  image: "#2f7ed8",
  pdf: "#dc3a40",
  bootstrap: "#7a4be0",
  design: "#d6419a",
  creator: "#e39a12",
  ai: "#0f9d94",
  data: "#1f9d55",
  text: "#4a63c9",
  file: "#a8842c",
  media: "#a944c6",
  research: "#3a86a8",
};

/** Each folder's own shades: its front, its tab and back, and its front while it is open. The same hues as KIND, light enough for dark text. */
export const SHADES: Record<string, [string, string, string]> = {
  image: ["#53a0fd", "#418fea", "#6fafff"],
  pdf: ["#fe5c5c", "#ea494c", "#ff7b76"],
  bootstrap: ["#a082fe", "#9267fe", "#ad96ff"],
  design: ["#ff68be", "#eb55ac", "#ff87c8"],
  creator: ["#f7ad34", "#e59c16", "#ffbf63"],
  ai: ["#48c1b7", "#31afa6", "#59cfc5"],
  data: ["#44b86f", "#2ea75e", "#55c77c"],
  text: ["#6f8df7", "#607ce4", "#7f9dfe"],
  file: ["#caa551", "#b9943f", "#d9b45f"],
  media: ["#d26cf0", "#bf5bdd", "#e07cfe"],
  research: ["#61acd0", "#509bbe", "#70bade"],
};
export const shadesOf = (id: string) => ({ "--front": SHADES[id][0], "--back": SHADES[id][1], "--lit": SHADES[id][2] });

/** The folder for files that are still held over the page. Browsers only tell their type, so some have none. */
export function folderForTypes(types: string[]): number {
  const names: [RegExp, string][] = [
    [/spreadsheet|ms-excel(?!.*csv)/, "a.xlsx"],
    [/csv/, "a.csv"],
    [/json/, "a.json"],
    [/zip/, "a.zip"],
    [/^text\/html/, "a.html"],
    [/^text\//, "a.txt"],
    [/^(image|audio|video)\/|pdf/, "a"],
  ];
  const files = types.map((type) => {
    const name = names.find(([t]) => t.test(type))?.[1];
    return name && new File([], name, { type });
  });
  return files.length && files.every((f) => !!f) ? folderFor(openWith(files as File[]).tools) : -1;
}

/** Shorter lines for the sections whose own line is too long for a folder. */
const LINES: Record<string, string> = {
  bootstrap: "A theme, components and icons for Bootstrap 5.",
  data: "Combine, split, compare and clean Excel files.",
  text: "Count, convert, compare and clean text.",
  research: "Plan a study, prepare data and write it up.",
};

function folderOf(s: Section): Folder {
  const live = liveItemsOf(s);
  const popular = popularOf(s).filter((p) => p.live);
  const top = [...popular, ...live.filter((i) => !popular.includes(i))].slice(0, ON_SHEET);
  return { id: s.id, name: s.name, title: s.title, href: hasPage(s) ? s.href : live[0].href, icon: s.icon, line: LINES[s.id] ?? s.line, count: live.length, all: s.id === "bootstrap" ? "Bootstrap+ home" : `All ${live.length} ${inSentence(s)}`, top };
}

/** In the order of the top bar on the other pages: the main sections, AI tools, then the rest. */
export const FOLDERS: Folder[] = [
  ...barSections().map(folderOf),
  {
    id: "ai",
    name: "AI tools",
    title: "AI tools",
    href: AI_HREF,
    icon: AI_ICON,
    line: "Read text, enlarge photos and clean up voices.",
    count: AI_TOOLS.length,
    all: `All ${AI_TOOLS.length} AI tools`,
    top: AI_TOOLS.map((t) => ({ name: t.name, href: `/${t.slug}`, icon: t.icon })),
  },
  ...moreSections().map(folderOf),
];

/** The folder that holds most of the likeliest tools for a file. A tool counts double in its own section. */
export function folderFor(tools: ToolDef[]): number {
  const likely = tools.slice(0, 5).map((t) => `/${t.slug}`);
  const points = [...barSections(), ...moreSections()].map((s) => ({ id: s.id as string, n: liveItemsOf(s).reduce((a, i) => a + (likely.includes(i.href) ? (i.also ? 1 : 2) : 0), 0) }));
  const best = points.reduce((a, b) => (b.n > a.n ? b : a));
  return best.n ? FOLDERS.findIndex((f) => f.id === best.id) : -1;
}

/** The tools for a file that this folder holds, likeliest first. */
export function toolsInFolder(at: number, tools: ToolDef[]): ToolDef[] {
  const s = [...barSections(), ...moreSections()].find((x) => x.id === FOLDERS[at].id);
  const has = new Set(s ? liveItemsOf(s).map((i) => i.href) : []);
  return tools.filter((t) => has.has(`/${t.slug}`));
}
