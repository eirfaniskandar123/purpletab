import type { LucideIcon } from "lucide-react";
import { AI_HREF, AI_ICON, AI_TOOLS } from "@/tools/ai-tools";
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

/** Tools on a sheet. Low screens show the first five. */
export const ON_SHEET = 7;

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
