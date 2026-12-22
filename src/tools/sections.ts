import {
  Blocks,
  Braces,
  CircleDashed,
  Clapperboard,
  FileText,
  FolderArchive,
  GraduationCap,
  Image as ImageIcon,
  type LucideIcon,
  Megaphone,
  Palette,
  Sheet,
} from "lucide-react";
import { getTool } from "./registry";

/**
 * The site's sections (docs/REVAMP.md). Each section lists its tools in groups, by job.
 * A live tool is named by its registry slug, so its name and icon come from the registry.
 * Anything else is a planned tool: it's shown with a placeholder icon and doesn't open.
 * A slug with a + in front ("+qr-code-generator") is a tool listed here too: its home, sidebar and breadcrumb stay in its own section.
 */

export type SectionId = "image" | "pdf" | "bootstrap" | "design" | "creator" | "data" | "text" | "file" | "media" | "research";

export interface SectionItem {
  name: string;
  href: string;
  icon: LucideIcon;
  live: boolean;
  /** One line for cards and lists. */
  short?: string;
  /** Listed here too; the tool's home is another section. */
  also?: boolean;
}

export interface Section {
  id: SectionId;
  name: string;
  /** Heading of the section page, like "Image tools". */
  title: string;
  href: string;
  icon: LucideIcon;
  line: string;
  /** Three tools for the navbar preview and the "Most used" cards, best first. */
  popular: string[];
  groups: { name: string; items: SectionItem[] }[];
}

/** Sections that may have their own place in the navbar. The rest wait under More. */
export const BAR_SECTIONS: SectionId[] = ["image", "pdf", "bootstrap", "design", "creator"];

/** A section gets its own page, and a place in the bar, once it has this many live tools. */
export const MIN_TOOLS_FOR_PAGE = 3;

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** A registry slug becomes the live tool; any other text becomes a planned tool of that name. */
function item(entry: string): SectionItem {
  const also = entry.startsWith("+");
  const t = getTool(also ? entry.slice(1) : entry);
  if (t) return { name: t.name, href: `/${t.slug}`, icon: t.icon, live: true, short: t.short, ...(also && { also }) };
  return { name: entry, href: `/${slugify(entry)}`, icon: CircleDashed, live: false };
}

type Raw = Omit<Section, "groups"> & { groups: [string, string[]][] };

const RAW: Raw[] = [
  {
    id: "image",
    name: "Image",
    title: "Image tools",
    href: "/image-tools",
    icon: ImageIcon,
    line: "Make photos smaller, change their format and fix them.",
    popular: ["Compress image", "Remove background", "HEIC to JPG"],
    groups: [
      ["Make smaller", ["compress-image", "resize-image", "crop-image"]],
      ["Change format", ["convert-to-jpg", "convert-to-png", "convert-to-webp", "heic-to-jpg", "svg-to-png"]],
      ["Fix & edit", ["rotate-image", "add-watermark", "blur-image", "remove-metadata", "remove-background", "upscale-image", "add-border", "text-on-image", "photo-filters", "adjust-quality", "annotate-screenshot", "image-compare", "+text-from-picture"]],
      ["Make graphics", ["social-media-sizes", "collage", "gif-maker", "image-splitter", "screenshot-mockups"]],
    ],
  },
  {
    id: "pdf",
    name: "PDF",
    title: "PDF tools",
    href: "/pdf-tools",
    icon: FileText,
    line: "Merge, split, sign and convert PDFs without uploading them.",
    popular: ["Merge PDF", "Compress PDF", "Sign PDF"],
    groups: [
      ["Organise", ["merge-pdf", "split-pdf", "organize-pdf", "crop-pdf"]],
      ["Convert", ["image-to-pdf", "excel-to-pdf", "pdf-to-excel", "pdf-to-jpg", "pdf-to-text", "+text-from-picture"]],
      ["Edit & compress", ["compress-pdf", "add-page-numbers", "watermark-pdf"]],
      ["Sign & protect", ["sign-pdf", "protect-pdf", "redact-pdf"]],
    ],
  },
  {
    id: "bootstrap",
    name: "Bootstrap+",
    title: "Bootstrap+",
    href: "/bootstrap",
    icon: Blocks,
    line: "A theme, components and icons that work together on Bootstrap 5.",
    popular: ["Theme Builder", "Components", "Icons"],
    groups: [["Make and copy", ["theme-builder", "components", "icons", "ui.css & ui.js guide", "Page templates"]]],
  },
  {
    id: "design",
    name: "Design",
    title: "Design tools",
    href: "/design-tools",
    icon: Palette,
    line: "Colours, CSS effects, favicons and graphics.",
    popular: ["Color palette", "Icon Refactor", "Pixel Profile Maker"],
    groups: [
      ["Colour", ["color-palette", "contrast-checker", "color-blindness-check"]],
      ["CSS", ["gradient-generator", "shadow-generator", "css-effects", "type-scale"]],
      ["Icons & favicons", ["icon-refactor", "svg-optimizer"]],
      ["Graphics", ["pixel-profile-maker", "pattern-generator", "link-preview-image"]],
    ],
  },
  {
    id: "creator",
    name: "Creator",
    title: "Creator tools",
    href: "/creator-tools",
    icon: Megaphone,
    line: "Links, posts, pictures and video, ready to share.",
    popular: ["Link cleaner", "UTM link builder", "Fancy text"],
    groups: [
      ["Links", ["link-cleaner", "utm-builder", "whatsapp-link", "email-sms-link", "calendar-event", "link-extractor", "+qr-code-generator"]],
      ["Write posts", ["caption-helper", "fancy-text", "+word-counter", "+case-converter"]],
      ["Pictures for posts", ["+social-media-sizes", "+image-splitter", "+collage", "+text-on-image", "+screenshot-mockups", "safe-zones", "thumbnail-maker", "carousel-maker", "feed-planner"]],
      ["Video for posts", ["+vertical-video", "+subtitles", "+logo-on-video", "+video-to-gif", "+compress-video", "+trim-video"]],
    ],
  },
  {
    id: "data",
    name: "Excel & data",
    title: "Excel & data tools",
    href: "/data-tools",
    icon: Sheet,
    line: "Combine, split, compare and clean Excel files, and work with CSV and JSON.",
    popular: ["Combine Excel files", "PDF to Excel", "CSV studio"],
    groups: [
      ["Excel files", ["combine-excel", "split-sheet", "compare-sheets", "clean-up-sheet", "+pdf-to-excel", "+excel-to-pdf"]],
      ["View & clean", ["csv-studio", "match-data", "json-studio", "+remove-personal-details"]],
      ["Convert", ["csv-to-json", "json-to-typescript", "csv-to-sql", "+csv-to-table"]],
      ["Make", ["charts-from-csv", "mock-data"]],
    ],
  },
  {
    id: "text",
    name: "Text & code",
    title: "Text & code tools",
    href: "/text-tools",
    icon: Braces,
    line: "Count, convert and clean text, plus everyday developer helpers.",
    popular: ["Word counter", "QR code generator", "Image to Base64"],
    groups: [
      ["Text", ["word-counter", "case-converter", "text-cleaner", "+link-cleaner", "text-compare", "text-from-picture", "lorem-ipsum"]],
      ["Documents", ["docs-builder", "flowchart-maker", "+annotate-screenshot", "markdown-editor"]],
      ["Encode & generate", ["image-to-base64", "encode-decode", "qr-code-generator", "password-generator", "uuid-hash-generator"]],
      ["Developer", ["json-formatter", "regex-tester", "jwt-decoder", "time-converter"]],
    ],
  },
  {
    id: "file",
    name: "File",
    title: "File tools",
    href: "/file-tools",
    icon: FolderArchive,
    line: "ZIP, check, rename and lock any file.",
    popular: ["ZIP maker & opener", "File hash", "Encrypt a file"],
    groups: [
      ["Archives", ["zip-files", "batch-rename"]],
      ["Check", ["file-hash", "what-is-this-file", "duplicate-finder"]],
      ["Secure", ["encrypt-file"]],
    ],
  },
  {
    id: "media",
    name: "Media",
    title: "Media tools",
    href: "/media-tools",
    icon: Clapperboard,
    line: "Trim, edit, convert and record video and audio.",
    popular: ["Video to GIF", "Compress video", "Extract audio"],
    groups: [
      ["Video", ["video-to-gif", "compress-video", "trim-video", "save-a-frame", "video-speed", "logo-on-video", "vertical-video", "subtitles"]],
      ["Audio", ["extract-audio", "audio-converter", "voice-cleanup"]],
      ["Record", ["screen-recorder"]],
    ],
  },
  {
    id: "research",
    name: "Research",
    title: "Research tools",
    href: "/research-tools",
    icon: GraduationCap,
    line: "Plan a study, get your data ready, and write it up with references, figures and equations.",
    popular: ["Citation generator", "Statistics calculator", "Charts from CSV"],
    groups: [
      ["Plan a study", ["statistics-calculator", "sample-size-calculator", "random-groups"]],
      ["Get your data ready", ["remove-personal-details", "+csv-studio"]],
      ["Write it up", ["citation-generator", "bibtex-ris-converter", "journal-figure", "equation-editor", "csv-to-table", "+charts-from-csv"]],
    ],
  },
];

export const SECTIONS: Section[] = RAW.map((s) => ({ ...s, groups: s.groups.map(([name, entries]) => ({ name, items: entries.map(item) })) }));

export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);
export const itemsOf = (s: Section) => s.groups.flatMap((g) => g.items);
export const liveItemsOf = (s: Section) => itemsOf(s).filter((i) => i.live);

/** The section a page belongs to, by its address: the tool's home, not a section that only lists it too. */
export const sectionOfHref = (href: string) => SECTIONS.find((s) => s.href === href || itemsOf(s).some((i) => i.href === href && !i.also));

/** A section has its own page once it has enough live tools. */
export const hasPage = (s: Section) => liveItemsOf(s).length >= MIN_TOOLS_FOR_PAGE;

/** Sections with their own item in the navbar. */
export const barSections = () => SECTIONS.filter((s) => BAR_SECTIONS.includes(s.id) && hasPage(s));

/** Sections listed under More: every other section with at least one live tool. */
export const moreSections = () => SECTIONS.filter((s) => liveItemsOf(s).length > 0 && !barSections().includes(s));

/** A section's title in the middle of a sentence: "image tools", "PDF tools". */
export const inSentence = (s: Section) => s.title.toLowerCase().replace("pdf", "PDF");

/** The popular tools of a section, as items (live ones first). */
export const popularOf = (s: Section) =>
  s.popular
    .map((n) => itemsOf(s).find((i) => i.name === n))
    .filter((i): i is SectionItem => !!i)
    .sort((a, b) => Number(b.live) - Number(a.live));
