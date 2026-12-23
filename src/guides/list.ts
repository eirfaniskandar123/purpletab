/** The guides, without their text: menus, search and tool pages use this small list. The text is in ./articles. */
export interface Guide {
  slug: string;
  title: string;
  line: string;
  /** The tools it uses, the main one first. Each of these tools links back to the guide. */
  tools: string[];
  /** Tools it only mentions. */
  also?: string[];
  /** The day the text or the numbers last changed. */
  updated: string;
  tested: string;
}

export const GUIDES_HREF = "/guides";
export const GUIDES_LINE = "Step-by-step help for jobs that take more than one tool.";

export const GUIDE_LIST: Guide[] = [
  {
    slug: "pdf-upload-limit",
    title: "Get a PDF under an upload limit",
    line: "Work out how much smaller it has to be, and get there without blurring the text.",
    tools: ["compress-pdf", "organize-pdf", "split-pdf"],
    also: ["pdf-to-jpg", "protect-pdf"],
    updated: "2026-12-23",
    tested: "Tested on a ten-page scan",
  },
  {
    slug: "photos-for-online-forms",
    title: "Prepare photos for an online form",
    line: "Get the shape, the size in pixels and the file size right, for one photo or fifty.",
    tools: ["crop-image", "resize-image", "compress-image", "convert-to-jpg"],
    also: ["what-is-this-file"],
    updated: "2026-12-23",
    tested: "Tested on a 926 KB portrait",
  },
  {
    slug: "phone-photos-to-pdf",
    title: "Turn phone photos of papers into one PDF",
    line: "Readable pages in the right order, without the table around them.",
    tools: ["image-to-pdf", "crop-pdf", "compress-pdf"],
    also: ["organize-pdf"],
    updated: "2026-12-23",
    tested: "Tested on five photos",
  },
  {
    slug: "combine-monthly-excel-files",
    title: "Join monthly Excel files into one sheet",
    line: "One table from twelve files, with different headings, repeats and mixed dates sorted out.",
    tools: ["combine-excel", "clean-up-sheet", "compare-sheets"],
    updated: "2026-12-23",
    tested: "Tested on twelve files",
  },
];

export const guideHref = (g: Guide) => `${GUIDES_HREF}/${g.slug}`;
export const getGuide = (slug: string) => GUIDE_LIST.find((g) => g.slug === slug);
export const guidesFor = (tool: string) => GUIDE_LIST.filter((g) => g.tools.includes(tool));
/** "2026-12-23" as "23 December 2026". */
export const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
