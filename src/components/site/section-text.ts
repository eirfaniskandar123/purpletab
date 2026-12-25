import type { SectionId } from "@/tools/sections";

/** The words on the section pages. */

/** "Which format to use" and the like: a name, what it is best for, and something good to know. */
export interface Help {
  h: string;
  p: string;
  /** The names are short file formats, not tools. */
  formats?: boolean;
  rows: [string, string, string][];
}
export const GUIDE: Partial<Record<SectionId, Help>> = {
  image: {
    h: "Which image format to use",
    p: "Each format suits a different job. Pick by where the picture will go.",
    formats: true,
    rows: [
      ["JPG", "Photos to share or email", "Small files, no transparency"],
      ["PNG", "Logos, screenshots, flat colour", "Keeps transparency and sharp edges"],
      ["WebP", "Pictures on websites", "Smaller than JPG at the same look"],
      ["HEIC", "Photos taken on an iPhone", "Small, but many apps can't open it"],
      ["SVG", "Icons and logos that scale", "Stays sharp at any size"],
    ],
  },
  pdf: {
    h: "Which PDF tool to use",
    p: "Pick by what you need to do with the file.",
    rows: [
      ["Merge PDF", "Several files that belong together", "Keeps text and links"],
      ["Split PDF", "One part of a long PDF", "Pick pages or cut every few"],
      ["Organise pages", "Scans out of order or sideways", "Reorder, turn and delete pages"],
      ["Add page numbers", "Reports, theses and booklets", "Pick the corner and first number"],
      ["Watermark PDF", "Drafts and confidential copies", "Diagonal, straight or repeated"],
      ["Compress PDF", "A file too big to email or upload", "Shrinks pictures, keeps text sharp"],
      ["PDF to JPG", "A page to post, paste or share", "One image per page"],
      ["Sign PDF", "Forms and letters that need your signature", "Draw it or upload a photo"],
      ["Protect & unlock PDF", "Private files, or a password you're tired of typing", "AES-256 lock, or a copy without it"],
      ["Image to PDF", "Photos or scans to send as one file", "Pick page size and margins"],
    ],
  },
  text: {
    h: "Which text tool to use",
    p: "Pick by what you need to do with your text.",
    rows: [
      ["Word counter", "Essays, posts and forms with a limit", "Counts as you type"],
      ["Case converter", "Text typed in caps, or code names", "Title Case to snake_case"],
      ["QR code generator", "Links, menus and Wi-Fi for guests", "PNG or SVG, never expires"],
      ["Password generator", "A new account or a password change", "Secure random, never saved"],
      ["JSON formatter", "API replies and config files", "Shows the line of a mistake"],
    ],
  },
  data: {
    h: "Which data tool to use",
    p: "Pick by what you need to do with your file.",
    rows: [
      ["Combine Excel files", "The same sheet from several people or months", "Matches the columns by name"],
      ["Split a sheet", "One long sheet to share out by branch or month", "A file for each, in a ZIP"],
      ["Compare two sheets", "Two versions of a list", "Shows what changed, row by row"],
      ["Clean up a sheet", "Repeats, extra spaces and mixed dates", "Keeps your file’s look"],
      ["PDF to Excel", "Tables stuck in a PDF or a scan", "Numbers you can add up"],
      ["CSV studio", "A CSV to look through or tidy up", "Sort, search, remove repeats"],
      ["JSON studio", "A big JSON file or API reply to explore", "Tree, search, paths, CSV"],
      ["CSV to JSON", "Data for an app, an API or a chart", "Numbers kept exactly"],
      ["JSON to TypeScript", "Types for an API you call", "Optional keys and unions"],
      ["CSV to SQL", "Rows to load into a database", "PostgreSQL, MySQL or SQLite"],
    ],
  },
  file: {
    h: "Which file tool to use",
    p: "Pick by what you need to do with your files.",
    rows: [
      ["ZIP maker & opener", "Several files to send as one, or a ZIP to open", "Saves files one at a time"],
      ["Batch rename", "Hundreds of photos called IMG_0001", "Can use the date a photo was taken"],
      ["File hash", "A download to check before you open it", "MD5, SHA-1, SHA-256, SHA-512"],
      ["What is this file?", "A file that has no ending or won’t open", "Reads the first bytes, not the name"],
      ["Duplicate finder", "A folder with too many copies", "Finds photos that look alike too"],
      ["Encrypt a file", "Private files for the cloud or a USB stick", "AES-256, with a password"],
    ],
  },
  media: {
    h: "Which media tool to use",
    p: "Pick by what you need to do with your video or sound.",
    rows: [
      ["Compress video", "A video too large to send", "Fits it under the size you pick"],
      ["Trim video & audio", "A long file with one good part", "Exact, or fast with no quality lost"],
      ["Video to GIF", "A short moment for a chat or a guide", "Shows the size before you make it"],
      ["Extract audio", "The sound of a talk, lesson or song", "MP3, M4A or WAV"],
      ["Audio converter", "Voice messages and sounds that won't open", "Up to 50 files at once"],
      ["Screen & voice recorder", "Showing how something works, or a voice note", "Screen, camera or microphone"],
    ],
  },
  creator: {
    h: "Which creator tool to use",
    p: "Pick by what you are about to share.",
    rows: [
      ["Link cleaner", "Sharing a link you were sent", "Removes utm_, fbclid and share codes"],
      ["UTM link builder", "Seeing which post or email brought visits", "Same words every time, in lower case"],
      ["WhatsApp link generator", "Chats from your bio, site or a poster", "Opens a chat with your number"],
      ["Calendar event maker", "Events, classes and launches", "Right time in every time zone"],
      ["Caption helper", "One caption for several apps", "Shows what fits, and what shows before “more”"],
      ["Thumbnail maker", "A YouTube video that needs clicks", "See it at the sizes people see"],
      ["Carousel maker", "Tips or a story told in slides", "Pictures for Instagram, a PDF for LinkedIn"],
      ["Feed planner", "Seeing your grid before you post", "Up to 60 photos, no login"],
      ["Safe zones", "Text on a vertical video", "Marks what the buttons cover"],
      ["Vertical video", "A wide video for TikTok, Reels or Shorts", "Pick the part that shows"],
    ],
  },
  research: {
    h: "Which research tool to use",
    p: "Pick by where you are in your study.",
    rows: [
      ["Sample size calculator", "Before you start: how many people to ask", "Surveys and A/B tests"],
      ["Random groups", "Splitting people into groups or study arms", "Fair shuffle, CSV export"],
      ["Remove personal details", "Data with names in it that you want to share", "Swaps people for codes you can keep"],
      ["Statistics calculator", "What your numbers say", "Averages, spread, t test"],
      ["Charts from CSV", "A chart for a paper or a poster", "Error bars, at 300 or 600 dpi"],
      ["CSV to table", "Results to paste into Word or LaTeX", "Three lines, the way APA asks"],
      ["Journal figure", "Several pictures as one figure with A, B and C", "Checks the size and dpi a journal wants"],
      ["Equation editor", "A formula for a paper or slides", "PNG or SVG, and the LaTeX"],
      ["Citation generator", "References in APA, MLA, Harvard and more", "Finds a paper by its DOI"],
      ["BibTeX & RIS converter", "Moving references between programs", "Takes out repeats and tidies the keys"],
    ],
  },
  design: {
    h: "Which design tool to use",
    p: "Pick by what you are making. Text needs a contrast of at least 4.5 to 1 against its background, and the colour tools check it for you.",
    rows: [
      ["Color palette", "Colours to match a photo or a logo", "HEX, RGB and HSL, most common first"],
      ["Contrast checker", "Text on a coloured background", "Suggests the closest colour that passes"],
      ["Color blindness check", "Charts and maps that use colour", "Shows which colours get mixed up"],
      ["Gradient generator", "A background for a page or a button", "Up to 8 colours, with no dull grey middle"],
      ["CSS effects", "Glass, glow and loading shimmer", "A few lines of CSS, nothing to install"],
      ["Icon Refactor", "An app or a website that needs its icons", "Every size from one image, in a ZIP"],
      ["SVG optimizer", "Icons saved from a drawing program", "Up to 100 files, checked before and after"],
      ["Patterns & backgrounds", "A quiet background behind a heading", "12 patterns, as CSS, PNG or SVG"],
      ["Link preview image", "The picture under a shared link", "1200 × 630, with the tags to copy"],
    ],
  },
};
/** Folders to open next. */
export const RELATED: Record<Exclude<SectionId, "bootstrap"> | "ai", string[]> = {
  image: ["pdf", "design", "creator", "media"],
  pdf: ["image", "data", "file", "text"],
  design: ["image", "bootstrap", "creator", "text"],
  creator: ["image", "media", "design", "text"],
  data: ["research", "pdf", "text", "file"],
  text: ["data", "design", "creator", "research"],
  file: ["pdf", "data", "image", "media"],
  media: ["creator", "image", "ai", "file"],
  research: ["data", "text", "pdf", "design"],
  ai: ["image", "text", "media", "creator"],
};

const DEFAULT_FAQ: [string, string][] = [
  ["Are my files uploaded?", "No. Every tool runs inside your browser tab, so your files stay on your device."],
  ["Can I do many files at once?", "Yes, where it makes sense. Tools that take many files say so on their page."],
  ["Is there a size limit?", "Only your device's memory. Large files take longer on older phones."],
];
const FAQS: Partial<Record<SectionId, [string, string][]>> = {
  creator: [
    ["Can you shorten my links?", "No. A short link needs a server that keeps every link, and free short links get used for spam. These tools make full links in your browser, and Link cleaner makes long links shorter by removing tracking."],
    ["Are my links, numbers or messages saved anywhere?", "No. Everything runs in your browser, and nothing you type is sent to LocalTab. UTM link builder keeps your recent links in this browser only."],
    ["Will fancy text work everywhere?", "In most apps, yes. Some older phones show boxes for a few styles, and screen readers may read them letter by letter, so keep important words plain."],
  ],
};
export const faqOf = (id: SectionId) => FAQS[id] ?? DEFAULT_FAQ;
