import { liveItemsOf, popularOf, sectionById } from "@/tools/sections";

export const S = sectionById("image")!;
const POPULAR = popularOf(S);
export const TOOLS = liveItemsOf(S).map((i) => ({ ...i, slug: i.href.slice(1) }));
export type ImageTool = (typeof TOOLS)[number];
/** Each group starts with its most used tools. */
export const GROUPS = S.groups.map((g) => {
  const tools = TOOLS.filter((t) => g.items.some((i) => i.href === t.href));
  const top = (t: ImageTool) => POPULAR.some((p) => p.href === t.href);
  return { name: g.name, tools: [...tools.filter(top), ...tools.filter((t) => !top(t))] };
});
