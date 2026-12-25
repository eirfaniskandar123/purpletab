import type { ComponentType, ReactNode } from "react";
import { FOLDERS } from "@/components/home/folders";
import { faqOf, GUIDE, type Help, RELATED } from "@/components/site/section-text";
import { AI_LINE, AI_TOOLS } from "@/tools/ai-tools";
import { liveItemsOf, popularOf, type SectionId, sectionById } from "@/tools/sections";
import { ART } from "./art";
import { REST } from "./art/rest";

/**
 * What a folder's page shows, put together on the server. The pictures go to the browser as finished drawings, so a page
 * only loads its own.
 */
export interface FolderTool {
  slug: string;
  name: string;
  short: string;
  art: ReactNode;
}
export interface FolderGroup {
  name: string;
  tools: FolderTool[];
}
export type FolderId = Exclude<SectionId, "bootstrap"> | "ai";
export interface FolderView {
  /** Its shades (home/shades.ts) */
  id: FolderId;
  /** Its section, whose tools come first for a dropped file. */
  section?: SectionId;
  title: string;
  line: string;
  /** The picture and the words on the folder before a tool is picked. */
  rest: { art: ReactNode; title: string };
  /** The groups of names, by column. */
  columns: FolderGroup[][];
}

/** The groups in each column on a wide screen, by their place in the section, and what the folder says at rest. */
const PLAN: Record<FolderId, { columns: number[][]; rest: string; guides?: string[] }> = {
  image: { columns: [[0, 1], [2], [3]], rest: "One photo", guides: ["photos-for-online-forms", "remove-private-details", "phone-photos-to-pdf"] },
  pdf: { columns: [[0], [1], [2, 3]], rest: "One page", guides: ["pdf-upload-limit", "phone-photos-to-pdf", "pdf-table-to-excel"] },
  design: { columns: [[0], [1], [2, 3]], rest: "One design" },
  creator: { columns: [[0, 1], [2], [3]], rest: "One post", guides: ["send-a-video"] },
  data: { columns: [[0], [1], [2, 3]], rest: "One table", guides: ["combine-monthly-excel-files", "pdf-table-to-excel", "remove-private-details"] },
  text: { columns: [[0], [1, 3], [2]], rest: "One text" },
  file: { columns: [[0, 2], [1]], rest: "One file" },
  media: { columns: [[0], [1, 2]], rest: "One video", guides: ["send-a-video"] },
  research: { columns: [[0, 1], [2]], rest: "One study", guides: ["remove-private-details"] },
  ai: { columns: [[0], [1]], rest: "Pictures and sound" },
};

const AI_GROUPS = [
  { name: "Pictures", slugs: ["text-from-picture", "upscale-image", "remove-background"] },
  { name: "Sound", slugs: ["voice-cleanup"] },
];

type Item = Omit<FolderTool, "art"> & { icon: ComponentType<{ className?: string }> };

function groupsOf(id: FolderId): { name: string; items: Item[] }[] {
  if (id === "ai") return AI_GROUPS.map((g) => ({ name: g.name, items: g.slugs.map((s) => AI_TOOLS.find((t) => t.slug === s)!) }));
  const s = sectionById(id)!;
  const live = liveItemsOf(s).map((i) => i.href);
  const popular = popularOf(s).map((p) => p.href);
  return s.groups.map((g) => {
    const items = g.items.filter((i) => live.includes(i.href));
    // Each group starts with its most used tools.
    const sorted = [...items.filter((i) => popular.includes(i.href)), ...items.filter((i) => !popular.includes(i.href))];
    return { name: g.name, items: sorted.map((i) => ({ slug: i.href.slice(1), name: i.name, short: i.short!, icon: i.icon })) };
  });
}

export function folderView(id: FolderId): FolderView {
  const s = id === "ai" ? { title: "AI tools", line: AI_LINE } : sectionById(id)!;
  const groups = groupsOf(id).map((g) => ({
    name: g.name,
    tools: g.items.map(({ slug, name, short, icon: Icon }) => ({ slug, name, short, art: ART[slug] ?? <Icon className="fp-icon" /> })),
  }));
  const count = groups.reduce((n, g) => n + g.tools.length, 0);
  return {
    id,
    section: id === "ai" ? undefined : id,
    title: s.title,
    line: s.line,
    rest: { art: REST[id], title: `${PLAN[id].rest}, ${count} tools` },
    columns: PLAN[id].columns.map((c) => c.map((i) => groups[i])),
  };
}

/** The help below the folder. */
export function folderHelp(id: FolderId): { which?: Help; guides: string[]; questions: [string, string][]; next: { id: string; title: string; href: string; count: number }[] } {
  return {
    which: id === "ai" ? undefined : GUIDE[id],
    guides: PLAN[id].guides ?? [],
    questions: id === "ai" ? [] : faqOf(id),
    next: RELATED[id].map((n) => FOLDERS.find((f) => f.id === n)!),
  };
}
