export type PaperId = "photo" | "cutout" | "post" | "sign" | "page" | "scan" | "grid" | "chart" | "ui" | "swatches" | "code" | "vector" | "qr" | "type" | "film" | "wave" | "zip" | "cite" | "mug" | "link";

/** The papers that come out of each folder, and those that lie around when none is open. */
const OUT: Record<string, PaperId[]> = {
  none: ["photo", "sign", "grid", "post"],
  image: ["photo", "cutout", "swatches", "post"],
  pdf: ["sign", "page", "scan", "grid"],
  bootstrap: ["ui", "code", "swatches", "vector"],
  design: ["swatches", "vector", "type", "qr"],
  creator: ["post", "photo", "film", "type"],
  ai: ["scan", "photo", "wave", "cutout"],
  data: ["grid", "chart", "page", "code"],
  text: ["page", "code", "type", "qr"],
  file: ["zip", "photo", "grid", "sign"],
  media: ["film", "wave", "post", "photo"],
  research: ["cite", "chart", "page", "grid"],
};
/** Whose colour a paper has while no folder is open. */
export const REST: Partial<Record<PaperId, string>> = { photo: "image", sign: "pdf", grid: "data", post: "media" };
/** Every paper that can lie around the drawer. */
export const LOOSE = [...new Set(Object.values(OUT).flat())];
export const papersOf = (folder?: string) => OUT[folder ?? "none"];

/** Where four papers go around an open folder: beside its sheet first, then further out. In parts of the drawer's width. */
export function spots(center: number): number[] {
  if (center < 0) return [0.16, 0.39, 0.62, 0.86];
  return [-0.165, 0.165, -0.32, 0.32, -0.475, 0.475, 0.63, -0.63].map((d) => center + d).filter((x) => x > 0.03 && x < 0.97).slice(0, 4);
}
