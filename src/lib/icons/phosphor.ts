/**
 * Phosphor on the Icons page. Phosphor draws every icon as filled shapes on a 256 grid, in six
 * weights, so there is no stroke width: the weight is the choice. Each weight is an icon of its own
 * here, named ph-<name> for regular and ph-<name>-<weight> for the others (ph-floppy-disk,
 * ph-floppy-disk-bold, ph-floppy-disk-fill), so a Phosphor name never clashes with a Lucide one.
 * The data comes from public/phosphor (scripts/gen-phosphor-library.mjs).
 */
import type { Icon } from "./library";
import type { PhosphorWeight } from "./phosphor-meta";

export const PHOSPHOR_PREFIX = "ph-";
/** Phosphor's own name for the weights, in the order the page shows them. */
export const WEIGHT_LABELS: Record<PhosphorWeight, string> = { thin: "Thin", light: "Light", regular: "Regular", bold: "Bold", fill: "Fill", duotone: "Duotone" };
const ENDING: Record<PhosphorWeight, string> = { thin: "-thin", light: "-light", regular: "", bold: "-bold", fill: "-fill", duotone: "-duotone" };

/** The names file: { version, categories: [title], icons: [[name, "tags", [categoryIndex]]] }. */
export interface PhosphorNames {
  version: string;
  categories: string[];
  icons: [string, string, number[]][];
}
/** One weight's drawings, in the order of the names file. */
export interface PhosphorWeightFile {
  version: string;
  weight: PhosphorWeight;
  icons: string[];
}

export const phosphorName = (base: string, weight: PhosphorWeight) => `${PHOSPHOR_PREFIX}${base}${ENDING[weight]}`;

/** ph-floppy-disk-bold is floppy-disk in bold. Null if it isn't a Phosphor name. */
export function parsePhosphorName(name: string): { base: string; weight: PhosphorWeight } | null {
  if (!name.startsWith(PHOSPHOR_PREFIX)) return null;
  const rest = name.slice(PHOSPHOR_PREFIX.length);
  for (const w of ["thin", "light", "bold", "fill", "duotone"] as const) {
    if (rest.endsWith(ENDING[w]) && rest.length > ENDING[w].length) return { base: rest.slice(0, -ENDING[w].length), weight: w };
  }
  return rest ? { base: rest, weight: "regular" } : null;
}

/** The icons of one weight, ready for the page. */
export function readPhosphor(names: PhosphorNames, file: PhosphorWeightFile): Icon[] {
  if (names.icons.length !== file.icons.length || names.version !== file.version) throw new Error("The Phosphor files don't match");
  return names.icons.map(([base, tags, cats], i) => ({
    name: phosphorName(base, file.weight),
    base,
    inner: file.icons[i],
    fill: true,
    tags: tags ? tags.split(" ") : [],
    categories: cats.map((c) => names.categories[c]).filter(Boolean),
    aliases: [],
  }));
}
