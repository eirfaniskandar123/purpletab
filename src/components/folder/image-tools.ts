import { liveItemsOf, popularOf, sectionById } from "@/tools/sections";

export const S = sectionById("image")!;
const POPULAR = popularOf(S).filter((i) => i.live);
/** The most used first, then the rest in the order of their groups. */
export const TOOLS = [...POPULAR, ...liveItemsOf(S).filter((i) => !POPULAR.includes(i))].map((i) => ({
  ...i,
  slug: i.href.slice(1),
  big: POPULAR.includes(i),
  group: S.groups.find((g) => g.items.includes(i))!.name,
}));
export type ImageTool = (typeof TOOLS)[number];
/** Each group starts with its most used tools. */
export const GROUPS = S.groups.map((g) => ({ name: g.name, tools: TOOLS.filter((t) => t.group === g.name) }));
