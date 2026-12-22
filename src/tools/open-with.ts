import { HASH_MAX, LOCK_MAX, ZIP_MAX } from "@/lib/file/limits";
import { fileType } from "@/lib/image/decode";
import { AUDIO_TYPES, MEDIA_MAX, VIDEO_TYPES } from "@/lib/media/plan";
import { BASE64_IMAGES, LIVE_TOOLS, STILL_IMAGES, STILL_PHOTOS, type ToolDef } from "./registry";
import { liveItemsOf, sectionById, type SectionId, sectionOfHref } from "./sections";

/**
 * Which tools can open the files someone dropped. Each tool still checks its own files,
 * so this only has to agree with what the tools take.
 */

export type Kind = "image" | "pdf" | "video" | "audio" | "csv" | "sheet" | "json" | "text" | "html" | "refs" | "zip" | "locked" | "doc" | "other";

const MIB = 1024 * 1024;
const ANY = "any";

const extOf = (name: string) => (name.includes(".") ? `.${name.split(".").pop()!.toLowerCase()}` : "");

export function kindOf(file: File): Kind {
  const ext = extOf(file.name);
  const type = fileType(file);
  if (ext === ".locked") return "locked";
  if (ext === ".localtab-doc") return "doc";
  if (ext === ".zip") return "zip";
  if (type.startsWith("image/")) return "image";
  if (ext === ".pdf" || type === "application/pdf") return "pdf";
  if (ext === ".csv" || ext === ".tsv") return "csv";
  if ([".xlsx", ".xlsm", ".xltx", ".xltm", ".ods"].includes(ext)) return "sheet";
  if (ext === ".json" || ext === ".geojson") return "json";
  if (AUDIO_TYPES.includes(ext) || type.startsWith("audio/")) return "audio";
  if (VIDEO_TYPES.includes(ext) || type.startsWith("video/")) return "video";
  if ([".bib", ".bibtex", ".ris", ".nbib"].includes(ext)) return "refs";
  if ([".txt", ".md", ".log"].includes(ext)) return "text";
  if ([".html", ".htm"].includes(ext)) return "html";
  return "other";
}

interface Opens {
  kinds: Kind[] | typeof ANY;
  /** Image types, when the tool takes only some of them. */
  types?: string[];
  /** Takes several files at once. */
  many?: boolean;
  /** Endings of the same kind that it doesn't take. */
  except?: string[];
  /** The largest file it takes, in bytes. */
  max: number;
}

const DATA = 50 * MIB;
/** Spreadsheets that only Excel to PDF reads. */
const OLD = [".ods", ".xltx", ".xltm"];

/** Tools without a list of types in the registry. */
const OPENS: Record<string, Opens> = {
  "csv-studio": { kinds: ["csv", "text"], max: DATA },
  "csv-to-json": { kinds: ["csv", "text"], max: DATA },
  "csv-to-sql": { kinds: ["csv", "text"], max: DATA },
  "json-studio": { kinds: ["json"], max: DATA },
  "excel-to-pdf": { kinds: ["sheet", "csv"], max: DATA },
  "match-data": { kinds: ["sheet", "csv"], except: OLD, many: true, max: DATA },
  "combine-excel": { kinds: ["sheet", "csv"], except: OLD, many: true, max: DATA },
  "split-sheet": { kinds: ["sheet", "csv"], except: OLD, max: DATA },
  "compare-sheets": { kinds: ["sheet", "csv"], except: OLD, many: true, max: DATA },
  "clean-up-sheet": { kinds: ["sheet", "csv"], except: OLD, max: DATA },
  "json-to-typescript": { kinds: ["json"], max: DATA },
  "json-formatter": { kinds: ["json"], max: 5 * MIB },
  "word-counter": { kinds: ["text"], max: 5 * MIB },
  "case-converter": { kinds: ["text"], max: 5 * MIB },
  "text-cleaner": { kinds: ["text", "html"], max: 5 * MIB },
  "link-cleaner": { kinds: ["text"], max: 5 * MIB },
  "link-extractor": { kinds: ["text", "html"], max: 20 * MIB },
  "encode-decode": { kinds: ["text"], max: 5 * MIB },
  "random-groups": { kinds: ["text"], max: 5 * MIB },
  "statistics-calculator": { kinds: ["csv", "text"], max: DATA },
  "caption-helper": { kinds: ["text"], max: 5 * MIB },
  "text-compare": { kinds: ["text"], max: 20 * MIB },
  "regex-tester": { kinds: ["text"], max: 5 * MIB },
  "safe-zones": { kinds: ["image", "video"], max: 50 * MIB },
  "thumbnail-maker": { kinds: ["image"], types: STILL_IMAGES, max: 50 * MIB },
  "feed-planner": { kinds: ["image"], types: STILL_IMAGES, many: true, max: 50 * MIB },
  "image-to-base64": { kinds: ["image"], types: BASE64_IMAGES, max: 10 * MIB },
  "svg-optimizer": { kinds: ["image"], types: ["image/svg+xml"], many: true, max: 5 * MIB },
  "image-compare": { kinds: ["image"], types: STILL_IMAGES, many: true, max: 50 * MIB },
  "color-blindness-check": { kinds: ["image"], types: STILL_IMAGES, max: 50 * MIB },
  "markdown-editor": { kinds: ["text"], max: 5 * MIB },
  "icon-refactor": { kinds: ["image"], types: ["image/png", "image/jpeg", "image/svg+xml", "image/webp"], max: 15 * MIB },
  "compress-video": { kinds: ["video"], max: MEDIA_MAX },
  "video-to-gif": { kinds: ["video"], max: MEDIA_MAX },
  "trim-video": { kinds: ["video", "audio"], max: MEDIA_MAX },
  "save-a-frame": { kinds: ["video"], max: MEDIA_MAX },
  "video-speed": { kinds: ["video"], max: MEDIA_MAX },
  "logo-on-video": { kinds: ["video"], max: MEDIA_MAX },
  "vertical-video": { kinds: ["video"], max: MEDIA_MAX },
  subtitles: { kinds: ["video"], max: MEDIA_MAX },
  "extract-audio": { kinds: ["video"], many: true, max: MEDIA_MAX },
  "audio-converter": { kinds: ["audio", "video"], many: true, max: MEDIA_MAX },
  "voice-cleanup": { kinds: ["audio", "video"], max: MEDIA_MAX },
  "upscale-image": { kinds: ["image"], types: STILL_PHOTOS, max: 50 * MIB },
  "text-from-picture": { kinds: ["image", "pdf"], types: [...STILL_PHOTOS, "application/pdf"], many: true, max: 50 * MIB },
  "zip-files": { kinds: ANY, many: true, max: ZIP_MAX },
  "file-hash": { kinds: ANY, max: HASH_MAX },
  "encrypt-file": { kinds: ANY, max: LOCK_MAX },
  // These read a few bytes, or stream the file, so size doesn't matter. Batch rename's ZIP has its own limit.
  "batch-rename": { kinds: ANY, many: true, max: Infinity },
  "what-is-this-file": { kinds: ANY, max: Infinity },
  "duplicate-finder": { kinds: ANY, many: true, max: Infinity },
  "csv-to-table": { kinds: ["csv", "text"], max: 5 * MIB },
  "charts-from-csv": { kinds: ["csv"], max: DATA },
  "remove-personal-details": { kinds: ["sheet", "csv"], except: OLD, max: DATA },
  "journal-figure": { kinds: ["image", "pdf"], types: [...STILL_IMAGES, "application/pdf"], many: true, max: 50 * MIB },
  "docs-builder": { kinds: ["doc"], max: 300 * MIB },
  "bibtex-ris-converter": { kinds: ["refs"], max: 20 * MIB },
  "citation-generator": { kinds: ["refs"], max: 20 * MIB },
};

/** Tools with their own screen that take several files. The shared image tools all do. */
const MANY = new Set(["image-to-pdf", "merge-pdf", "compress-pdf", "collage", "gif-maker"]);

/** Converting a file to the type it already has does nothing. */
const MAKES: Record<string, string> = { "convert-to-jpg": "image/jpeg", "convert-to-png": "image/png", "convert-to-webp": "image/webp" };

/** The likeliest jobs for each kind of file, best first. */
const BEST: Record<string, string[]> = {
  image: ["compress-image", "resize-image", "remove-background", "convert-to-webp", "crop-image", "image-to-pdf"],
  "image/heic": ["heic-to-jpg", "convert-to-jpg", "compress-image", "image-to-pdf"],
  "image/svg+xml": ["svg-to-png", "svg-optimizer", "icon-refactor"],
  pdf: ["compress-pdf", "merge-pdf", "sign-pdf", "split-pdf", "pdf-to-excel"],
  csv: ["csv-studio", "clean-up-sheet", "csv-to-json", "match-data", "combine-excel"],
  refs: ["bibtex-ris-converter", "citation-generator"],
  sheet: ["excel-to-pdf", "clean-up-sheet", "combine-excel", "split-sheet", "compare-sheets", "match-data"],
  json: ["json-studio", "json-formatter"],
  text: ["word-counter", "text-cleaner", "case-converter"],
  html: ["link-extractor", "text-cleaner"],
  video: ["compress-video", "trim-video", "video-to-gif", "extract-audio", "save-a-frame", "subtitles", "video-speed", "vertical-video", "logo-on-video", "voice-cleanup"],
  audio: ["audio-converter", "voice-cleanup", "trim-video"],
  zip: ["zip-files"],
  locked: ["encrypt-file"],
  doc: ["docs-builder"],
  other: ["what-is-this-file"],
};

function opensOf(t: ToolDef): Opens | null {
  if (OPENS[t.slug]) return OPENS[t.slug];
  if (!t.accept) return null;
  return { kinds: t.accept.includes("application/pdf") ? ["pdf"] : ["image"], types: t.accept, many: t.kind === "image" || MANY.has(t.slug), max: 50 * MIB };
}

export interface OpenWith {
  tools: ToolDef[];
  /** Some tools were left out because the files are too big for them. */
  tooBig: boolean;
  /** Some tools were left out because they take one file at a time. */
  oneOnly: boolean;
}

/** The tools that can open all of these files, likeliest first. A section's own tools come before the rest. */
export function openWith(files: File[], section?: SectionId): OpenWith {
  const kinds = new Set(files.map(kindOf));
  const types = new Set(files.map(fileType));
  const only = kinds.size === 1 ? [...kinds][0] : undefined;
  const best = (types.size === 1 && BEST[[...types][0]]) || (only && BEST[only]) || [];
  const home = section && sectionById(section);
  const inSection = new Set(home ? liveItemsOf(home).map((i) => i.href) : []);
  const size = files.reduce((a, f) => a + f.size, 0);
  let tooBig = false;
  let oneOnly = false;

  const rank = (t: ToolDef) => {
    const b = best.indexOf(t.slug);
    const group = inSection.has(`/${t.slug}`) ? 0 : b < 0 && opensOf(t)!.kinds === ANY ? 2 : 1;
    return group * 100 + (b < 0 ? 50 : b);
  };

  const tools = LIVE_TOOLS.filter((t) => {
    const o = opensOf(t);
    if (!o) return false;
    if (o.kinds !== ANY && ![...kinds].every((k) => o.kinds.includes(k))) return false;
    if (o.except && files.some((f) => o.except!.includes(extOf(f.name)))) return false;
    // PDFs often arrive without a type, and their tools go by the name.
    if (o.types && only !== "pdf" && ![...types].every((ty) => o.types!.includes(ty))) return false;
    if (types.size === 1 && types.has(MAKES[t.slug])) return false;
    if (files.length > 1 && !o.many) {
      oneOnly = true;
      return false;
    }
    // A ZIP holds every file at once. Other tools skip the files that are too big and say so.
    const fits = t.slug === "zip-files" ? size <= o.max : files.some((f) => f.size <= o.max);
    if (!fits) tooBig = true;
    return fits;
  }).sort((a, b) => rank(a) - rank(b));

  return { tools, tooBig, oneOnly };
}

/** "Image", "PDF" and so on, shown under a tool's name. */
export const sectionNameOf = (t: ToolDef) => sectionOfHref(`/${t.slug}`)?.name ?? "";

const NAMES: Record<Kind, [string, string]> = {
  image: ["Image", "Images"],
  pdf: ["PDF", "PDFs"],
  video: ["Video", "Videos"],
  audio: ["Sound", "Sounds"],
  csv: ["Table", "Tables"],
  sheet: ["Spreadsheet", "Spreadsheets"],
  json: ["JSON", "JSON files"],
  text: ["Text", "Text files"],
  html: ["Web page", "Web pages"],
  refs: ["Reference list", "Reference lists"],
  zip: ["ZIP", "ZIPs"],
  locked: ["Locked file", "Locked files"],
  doc: ["Saved document", "Saved documents"],
  other: ["File", "Files"],
};

/** "Image", "PDFs" or "Different kinds of files". */
export function describeFiles(files: File[]): string {
  const kinds = new Set(files.map(kindOf));
  if (kinds.size > 1) return "Different kinds of files";
  return NAMES[[...kinds][0]][files.length > 1 ? 1 : 0];
}
