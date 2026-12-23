import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdSlot } from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/ads";
import { hasPage, inSentence, liveItemsOf, popularOf, type Section, SECTIONS, type SectionId, sectionById } from "@/tools/sections";
import { FileStart } from "./FileStart";
import { SectionLayout } from "./SectionLayout";

/** Draft content: the guides and questions are placeholders until each section page is written. */
const GUIDE: Partial<Record<SectionId, { h: string; p: string; first?: string; rows?: [string, string, string][] }>> = {
  image: {
    h: "Which image format to use",
    p: "Each format suits a different job. Pick by where the picture will go.",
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
    first: "Tool",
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
    first: "Tool",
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
    first: "Tool",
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
    first: "Tool",
    rows: [
      ["ZIP maker & opener", "Several files to send as one, or a ZIP to open", "Saves files one at a time"],
      ["File hash", "A download to check before you open it", "MD5, SHA-1, SHA-256, SHA-512"],
      ["Encrypt a file", "Private files for the cloud or a USB stick", "AES-256, with a password"],
    ],
  },
  media: {
    h: "Which media tool to use",
    p: "Pick by what you need to do with your video or sound.",
    first: "Tool",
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
    h: "Which link tool to use",
    p: "Pick by what you want people to do when they tap your link.",
    first: "Tool",
    rows: [
      ["Link cleaner", "Sharing a link you were sent", "Removes utm_, fbclid and share codes"],
      ["UTM link builder", "Seeing which post or email brought visits", "Same words every time, in lower case"],
      ["WhatsApp link generator", "Chats from your bio, site or a poster", "Opens a chat with your number"],
      ["Email & SMS link maker", "A Contact us button", "Subject and message filled in"],
      ["Calendar event maker", "Events, classes and launches", "Right time in every time zone"],
      ["Link extractor", "Every link in a page, email or document", "Duplicates removed, CSV export"],
    ],
  },
  research: {
    h: "Which research tool to use",
    p: "Pick by where you are in your study.",
    first: "Tool",
    rows: [
      ["Sample size calculator", "Before you start: how many people to ask", "Surveys and A/B tests"],
      ["Random groups", "Splitting people into groups or study arms", "Fair shuffle, CSV export"],
      ["Statistics calculator", "After: what your numbers say", "Averages, spread, t test"],
    ],
  },
  design: { h: "Colours that stay readable", p: "Text needs a contrast of at least 4.5 to 1 against its background. The colour tools check this, and every colour can go straight into Theme Builder." },
};
const RELATED: Partial<Record<SectionId, SectionId[]>> = { image: ["pdf", "design"], pdf: ["image", "text"], text: ["design", "data"], data: ["text", "file"], file: ["data", "pdf"], media: ["image", "file"], design: ["image", "bootstrap"], creator: ["image", "text"], research: ["data", "text"] };

const DROP: Partial<Record<SectionId, string>> = {
  image: "Drop images here",
  pdf: "Drop PDFs here",
  design: "Drop an image or SVG here",
  data: "Drop a CSV or JSON file here",
  text: "Drop a text or JSON file here",
  file: "Drop any file here",
  media: "Drop a video or sound file here",
  creator: "Drop a photo or video here",
  research: "Drop a CSV or text file here",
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

/** An ad with the space above it. Nothing at all until the ad unit's ID is set, so there is never an empty box. */
export const Ad = () =>
  AD_SLOTS.export ? (
    <div className="mt-10">
      <AdSlot id="export" />
    </div>
  ) : null;

export const H2 = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-10 text-xl font-semibold tracking-tight">{children}</h2>;

export function Faq({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      {items.map(([q, a], i) => (
        <details key={q} open={i === 0} className="group rounded-xl border border-border bg-card px-4">
          <summary className="flex min-h-13 cursor-pointer list-none items-center font-medium [&::-webkit-details-marker]:hidden">{q}</summary>
          <p className="pb-4 text-[15px] text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  );
}

const sectionLink = (s: Section) => (hasPage(s) ? s.href : (liveItemsOf(s)[0]?.href ?? s.href));

/** One template for every section's page, beside its sidebar. */
export function SectionPage({ id }: { id: SectionId }) {
  const s = sectionById(id)!;
  const guide = GUIDE[id];
  const related = (RELATED[id] ?? []).map((r) => SECTIONS.find((x) => x.id === r)!).filter((r) => liveItemsOf(r).length);
  return (
    <SectionLayout section={id} current={s.href}>
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex gap-2 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-foreground">
            {s.title}
          </span>
        </nav>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{s.title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{s.line}</p>
        <p className="mt-2 text-sm text-muted-foreground">{liveItemsOf(s).length} tools · free · runs in your browser</p>

        <FileStart section={id} className="mt-6" title={DROP[id] ?? "Drop files here"} note={`The ${inSentence(s)} that can open your file come first.`} />

        <H2>Most used</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {popularOf(s)
            .filter((p) => p.live)
            .map((p) => (
              <Link key={p.name} href={p.href} className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4 hover:border-muted-foreground">
                <span className="mb-2 grid size-11 place-items-center rounded-xl bg-muted">
                  <p.icon className="size-5" aria-hidden="true" />
                </span>
                <b className="font-semibold">{p.name}</b>
                <span className="text-[13.5px] text-muted-foreground">{p.short}</span>
              </Link>
            ))}
        </div>

        {s.groups.map((g) => (
          <section key={g.name}>
            <H2>
              {g.name} <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">{g.items.length}</span>
            </H2>
            <div className="grid gap-2 sm:grid-cols-2">
              {g.items.map((i) =>
                i.live ? (
                  <Link key={i.name} href={i.href} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-muted-foreground">
                    <i.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <span>
                      <b className="block font-medium">{i.name}</b>
                      <span className="text-[13px] text-muted-foreground">{i.short}</span>
                    </span>
                  </Link>
                ) : (
                  <span key={i.name} className="flex items-start gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-muted-foreground">
                    <i.icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <span>
                      <b className="block font-medium">{i.name}</b>
                      <span className="text-[13px]">Coming soon</span>
                    </span>
                  </span>
                ),
              )}
            </div>
          </section>
        ))}

        <Ad />

        {guide && (
          <section>
            <H2>{guide.h}</H2>
            <p className="text-muted-foreground">{guide.p}</p>
            {guide.rows && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-[14.5px]">
                  <thead>
                    <tr className="text-left text-[13px] text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">{guide.first ?? "Format"}</th>
                      <th className="px-4 py-2.5 font-medium">Best for</th>
                      <th className="px-4 py-2.5 font-medium">Good to know</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guide.rows.map((r) => (
                      <tr key={r[0]} className="border-t border-border">
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold">{r[0]}</td>
                        <td className="px-4 py-2.5">{r[1]}</td>
                        <td className="px-4 py-2.5">{r[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <H2>Questions</H2>
        <Faq items={FAQS[id] ?? DEFAULT_FAQ} />

        {related.length > 0 && (
          <>
            <H2>Related sections</H2>
            <div className="grid gap-3 sm:grid-cols-2">
              {related.map((r) => (
                <Link key={r.id} href={sectionLink(r)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 hover:border-muted-foreground">
                  <r.icon className="size-5.5" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-semibold">{r.title}</b>
                    <span className="text-[13px] text-muted-foreground">{r.line}</span>
                  </span>
                  <ArrowRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </SectionLayout>
  );
}
