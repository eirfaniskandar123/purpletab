/**
 * Phosphor on the Icons page. Phosphor draws every icon as filled shapes on a 256 grid, in six
 * weights, so there is no stroke width: the weight is the choice. Each weight is an icon of its own
 * here, named as Phosphor names it: floppy-disk for regular, and floppy-disk-<weight> for the rest
 * (floppy-disk-bold, floppy-disk-fill). No Phosphor name ends in a weight word, so a name reads
 * back into an icon and a weight without a list. The data comes from public/phosphor
 * (scripts/gen-phosphor-library.mjs).
 */
import { LEGACY_BY_PHOSPHOR } from "./legacy-names";
import type { Icon } from "./library";
import type { PhosphorWeight } from "./phosphor-meta";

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

export const phosphorName = (base: string, weight: PhosphorWeight) => `${base}${ENDING[weight]}`;

/** floppy-disk-bold is floppy-disk in bold. A name with no weight word is regular. Null if it can't be a name. */
export function parsePhosphorName(name: string): { base: string; weight: PhosphorWeight } | null {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) return null;
  for (const w of ["thin", "light", "bold", "fill", "duotone"] as const) {
    if (name.endsWith(ENDING[w]) && name.length > ENDING[w].length) return { base: name.slice(0, -ENDING[w].length), weight: w };
  }
  return { base: name, weight: "regular" };
}

/**
 * The icons of one weight, ready for the page. A regular icon carries the Lucide names it answers to
 * as older names. The other weights keep them for search only: a name that stood for one drawing
 * can't also mean five.
 */
export function readPhosphor(names: PhosphorNames, file: PhosphorWeightFile): Icon[] {
  if (names.icons.length !== file.icons.length || names.version !== file.version) throw new Error("The Phosphor files don't match");
  return names.icons.map(([base, tags, cats], i) => {
    const legacy = LEGACY_BY_PHOSPHOR[base] ?? [];
    return {
      name: phosphorName(base, file.weight),
      base,
      inner: file.icons[i],
      fill: true,
      tags: tags ? tags.split(" ") : [],
      categories: cats.map((c) => names.categories[c]).filter(Boolean),
      aliases: file.weight === "regular" ? legacy : [],
      legacy,
    };
  });
}
