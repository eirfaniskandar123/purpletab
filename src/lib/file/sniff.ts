/**
 * What a file really is, from its first bytes. Most kinds of file start with a fixed marker
 * (a "magic number"). Text files have none, so their content is read instead.
 */

export interface FileKind {
  name: string;
  /** The usual extensions, best first. An empty string means "often has none". */
  ext: string[];
  mime: string;
  /** What it is, in plain words. */
  line: string;
  /** LocalTab tools that open it, best first. */
  tools: string[];
  /** A program: opening it runs it. */
  danger?: boolean;
}

export const KINDS = {
  png: { name: "PNG picture", ext: ["png"], mime: "image/png", line: "A picture with sharp edges and see-through parts, common for screenshots and logos.", tools: ["compress-image", "convert-to-jpg", "resize-image"] },
  jpg: { name: "JPEG photo", ext: ["jpg", "jpeg", "jfif"], mime: "image/jpeg", line: "The usual format for photos from cameras and phones.", tools: ["compress-image", "resize-image", "remove-metadata"] },
  gif: { name: "GIF picture", ext: ["gif"], mime: "image/gif", line: "A small picture that may move, like a short loop.", tools: ["convert-to-png", "resize-image"] },
  webp: { name: "WebP picture", ext: ["webp"], mime: "image/webp", line: "A modern picture format made for websites. Some older apps can't open it.", tools: ["convert-to-jpg", "convert-to-png"] },
  heic: { name: "HEIC photo", ext: ["heic", "heif"], mime: "image/heic", line: "The photo format iPhones use. Many apps and websites can't open it until it's turned into a JPEG.", tools: ["heic-to-jpg"] },
  avif: { name: "AVIF picture", ext: ["avif"], mime: "image/avif", line: "A new, very small picture format. Newer browsers open it.", tools: ["convert-to-jpg", "convert-to-png"] },
  bmp: { name: "BMP picture", ext: ["bmp"], mime: "image/bmp", line: "An old, uncompressed Windows picture. Usually much bigger than it needs to be.", tools: ["convert-to-png", "convert-to-jpg"] },
  tif: { name: "TIFF picture", ext: ["tif", "tiff"], mime: "image/tiff", line: "A large, high-quality picture, used for scans and printing.", tools: ["convert-to-jpg"] },
  ico: { name: "Icon", ext: ["ico"], mime: "image/x-icon", line: "A Windows or website icon (favicon), often holding several sizes.", tools: ["icon-refactor"] },
  psd: { name: "Photoshop file", ext: ["psd"], mime: "image/vnd.adobe.photoshop", line: "A Photoshop picture with its layers. Photoshop, Photopea and GIMP open it.", tools: [] },
  svg: { name: "SVG drawing", ext: ["svg"], mime: "image/svg+xml", line: "A drawing made of shapes, so it stays sharp at any size. It's text inside.", tools: ["svg-to-png", "icon-refactor"] },
  pdf: { name: "PDF document", ext: ["pdf"], mime: "application/pdf", line: "A document that looks the same everywhere.", tools: ["compress-pdf", "merge-pdf", "pdf-to-excel"] },
  docx: { name: "Word document", ext: ["docx"], mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", line: "A Word document. Word, Google Docs, Pages and LibreOffice open it.", tools: [] },
  xlsx: { name: "Excel workbook", ext: ["xlsx", "xlsm"], mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", line: "An Excel spreadsheet. Excel, Google Sheets, Numbers and LibreOffice open it.", tools: ["excel-to-pdf", "clean-up-sheet", "combine-excel"] },
  pptx: { name: "PowerPoint deck", ext: ["pptx"], mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", line: "PowerPoint slides. PowerPoint, Google Slides and Keynote open it.", tools: [] },
  ole: { name: "Old Office file", ext: ["doc", "xls", "ppt", "msg"], mime: "application/x-ole-storage", line: "A file from Office 2003 or older (.doc, .xls or .ppt), or an Outlook message.", tools: [] },
  odf: { name: "OpenDocument file", ext: ["odt", "ods", "odp"], mime: "application/vnd.oasis.opendocument", line: "A LibreOffice document. Word and Excel open it too.", tools: ["excel-to-pdf"] },
  epub: { name: "EPUB e-book", ext: ["epub"], mime: "application/epub+zip", line: "An e-book. Apple Books, Google Play Books and most e-readers open it (Kindle through Send to Kindle).", tools: [] },
  apk: { name: "Android app", ext: ["apk"], mime: "application/vnd.android.package-archive", line: "An app for Android phones. Only install it if you trust where it came from.", tools: [] },
  jar: { name: "Java program", ext: ["jar"], mime: "application/java-archive", line: "A Java program. Only run it if you trust where it came from.", tools: [] },
  zip: { name: "ZIP archive", ext: ["zip"], mime: "application/zip", line: "A box of files packed together and made smaller.", tools: ["zip-files"] },
  rar: { name: "RAR archive", ext: ["rar"], mime: "application/vnd.rar", line: "Packed files. Windows 11, 7-Zip and The Unarchiver open it.", tools: [] },
  "7z": { name: "7-Zip archive", ext: ["7z"], mime: "application/x-7z-compressed", line: "Packed files. 7-Zip, Windows 11 and The Unarchiver open it.", tools: [] },
  gz: { name: "GZIP file", ext: ["gz", "tgz"], mime: "application/gzip", line: "One packed file, often a .tar of many files. Common on Linux and in code.", tools: [] },
  tar: { name: "TAR archive", ext: ["tar"], mime: "application/x-tar", line: "Files joined together without making them smaller. Common on Linux.", tools: [] },
  exe: { name: "Windows program", ext: ["exe", "dll", "msi", "scr"], mime: "application/x-msdownload", line: "A program that runs on Windows. Only open it if you trust where it came from.", tools: [], danger: true },
  elf: { name: "Linux program", ext: ["", "so", "bin"], mime: "application/x-executable", line: "A program for Linux or Android.", tools: [], danger: true },
  macho: { name: "Mac program", ext: ["", "dylib"], mime: "application/x-mach-binary", line: "A program for macOS.", tools: [], danger: true },
  mp3: { name: "MP3 audio", ext: ["mp3"], mime: "audio/mpeg", line: "Music or a voice recording. Plays almost anywhere.", tools: ["audio-converter"] },
  m4a: { name: "M4A audio", ext: ["m4a", "aac"], mime: "audio/mp4", line: "Audio from an iPhone, iTunes or a voice memo. Most players open it, but some apps want MP3.", tools: ["audio-converter"] },
  wav: { name: "WAV audio", ext: ["wav"], mime: "audio/wav", line: "Uncompressed audio: top quality, but large.", tools: ["audio-converter"] },
  ogg: { name: "Ogg audio", ext: ["ogg", "oga", "opus"], mime: "audio/ogg", line: "Audio often used by games and voice apps such as WhatsApp.", tools: ["audio-converter"] },
  flac: { name: "FLAC audio", ext: ["flac"], mime: "audio/flac", line: "Lossless music: smaller than WAV with the same quality.", tools: ["audio-converter"] },
  mp4: { name: "MP4 video", ext: ["mp4", "m4v"], mime: "video/mp4", line: "The usual video format. Plays almost anywhere.", tools: ["compress-video", "trim-video", "extract-audio"] },
  mov: { name: "QuickTime video", ext: ["mov"], mime: "video/quicktime", line: "Video from an iPhone or a Mac.", tools: ["compress-video", "trim-video"] },
  webm: { name: "WebM video", ext: ["webm", "mkv"], mime: "video/webm", line: "A video format made for the web, used by screen recorders.", tools: ["compress-video", "video-to-gif"] },
  avi: { name: "AVI video", ext: ["avi"], mime: "video/x-msvideo", line: "An old Windows video format.", tools: [] },
  ttf: { name: "TrueType font", ext: ["ttf"], mime: "font/ttf", line: "A font. Double-click it to install it.", tools: [] },
  otf: { name: "OpenType font", ext: ["otf"], mime: "font/otf", line: "A font. Double-click it to install it.", tools: [] },
  woff: { name: "Web font", ext: ["woff", "woff2"], mime: "font/woff2", line: "A font packed for websites. Turn it into .ttf to install it.", tools: [] },
  sqlite: { name: "SQLite database", ext: ["sqlite", "db", "sqlite3"], mime: "application/vnd.sqlite3", line: "A small database in one file, used inside many apps.", tools: [] },
  ics: { name: "Calendar event", ext: ["ics"], mime: "text/calendar", line: "One or more calendar events. Open it to add them to your calendar.", tools: ["calendar-event"] },
  vcf: { name: "Contact card", ext: ["vcf"], mime: "text/vcard", line: "A contact. Open it to add it to your contacts.", tools: [] },
  html: { name: "Web page", ext: ["html", "htm"], mime: "text/html", line: "A web page saved as a file. Opens in any browser.", tools: [] },
  xml: { name: "XML file", ext: ["xml"], mime: "application/xml", line: "Data written as tags, read by apps rather than people.", tools: [] },
  json: { name: "JSON data", ext: ["json"], mime: "application/json", line: "Data for apps and websites, written as text.", tools: ["json-formatter", "json-studio"] },
  csv: { name: "CSV table", ext: ["csv", "tsv", "txt"], mime: "text/csv", line: "A table written as plain text, one row per line. Excel and Google Sheets open it.", tools: ["csv-studio", "excel-to-pdf", "csv-to-json"] },
  txt: { name: "Plain text", ext: ["txt", "md", "log"], mime: "text/plain", line: "Plain text, with no formatting.", tools: ["word-counter", "text-cleaner"] },
  rtf: { name: "Rich text", ext: ["rtf"], mime: "application/rtf", line: "Formatted text that Word, WordPad and TextEdit open.", tools: [] },
  locked: { name: "File locked by LocalTab", ext: ["locked"], mime: "application/octet-stream", line: "A file locked with a password by LocalTab's Encrypt a file tool.", tools: ["encrypt-file"] },
} satisfies Record<string, FileKind>;

export type KindId = keyof typeof KINDS;

export interface Sniffed {
  kind: KindId | null;
  /** How many of the first bytes are the marker. */
  marker: number;
  width?: number;
  height?: number;
  pdfVersion?: string;
  /** For text: the encoding and the line endings. */
  encoding?: string;
  lineEnds?: "crlf" | "lf" | "none";
  /** One more detail, such as the first file inside a ZIP. */
  note?: string;
}

/** How many bytes sniff() needs. */
export const SNIFF_BYTES = 8192;

const latin = (b: Uint8Array, a = 0, z = b.length) => {
  let s = "";
  for (let i = a; i < Math.min(z, b.length); i++) s += String.fromCharCode(b[i]);
  return s;
};
const at = (b: Uint8Array, off: number, sig: number[]) => sig.every((x, i) => b[off + i] === x);
const be16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const le16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const be32 = (b: Uint8Array, i: number) => b[i] * 0x1000000 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]);

function jpegSize(b: Uint8Array): [number, number] | undefined {
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [be16(b, i + 7), be16(b, i + 5)];
    if (m === 0xd8 || m === 0x01 || m === 0xff || (m >= 0xd0 && m <= 0xd7)) {
      i += m === 0xff ? 1 : 2;
      continue;
    }
    i += 2 + be16(b, i + 2);
  }
  return undefined;
}

function sniffText(b: Uint8Array): Sniffed {
  const bom8 = at(b, 0, [0xef, 0xbb, 0xbf]);
  const bom16 = at(b, 0, [0xff, 0xfe]) || at(b, 0, [0xfe, 0xff]);
  const n = Math.min(b.length, SNIFF_BYTES);
  if (!bom16) for (let i = 0; i < n; i++) if (b[i] === 0) return { kind: null, marker: 0 };
  let text: string;
  let encoding: string;
  // The end of the sample may cut a letter in half, so the last 3 bytes may fail to decode.
  const body = b.subarray(0, n);
  if (bom16) {
    text = new TextDecoder(b[0] === 0xff ? "utf-16le" : "utf-16be").decode(body.subarray(2));
    encoding = "UTF-16";
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(n === b.length ? body.subarray(bom8 ? 3 : 0) : body.subarray(bom8 ? 3 : 0, Math.max(bom8 ? 3 : 0, n - 3)));
      encoding = bom8 ? "UTF-8 with a byte order mark" : "UTF-8";
    } catch {
      text = latin(body);
      encoding = "Windows-1252, an older Windows format";
    }
  }
  const lineEnds = /\r\n/.test(text) ? "crlf" : /\n/.test(text) ? "lf" : "none";
  const marker = bom8 ? 3 : bom16 ? 2 : 0;
  const base = { marker, encoding, lineEnds } as const;
  const t = text.trimStart();
  if (/^<svg[\s>]|^<\?xml[^>]*>\s*(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(t)) return { kind: "svg", ...base };
  if (/^<!doctype html|^<html[\s>]|^<head[\s>]/i.test(t)) return { kind: "html", ...base };
  if (/^<\?xml/.test(t)) return { kind: "xml", ...base };
  if (/^BEGIN:VCALENDAR/i.test(t)) return { kind: "ics", ...base };
  if (/^BEGIN:VCARD/i.test(t)) return { kind: "vcf", ...base };
  if (/^[[{]/.test(t)) {
    try {
      JSON.parse(text);
      return { kind: "json", ...base };
    } catch {
      if (b.length > n) return { kind: "json", ...base, note: "Looks like JSON. Only the start was checked." };
    }
  }
  const lines = text
    .split(/\r?\n/)
    .slice(0, b.length > n ? -1 : undefined)
    .filter((l) => l.trim())
    .slice(0, 20);
  for (const [d, word] of [
    [",", "commas"],
    [";", "semicolons"],
    ["\t", "tabs"],
    ["|", "bars"],
  ] as const) {
    const c = lines.map((l) => l.split(d).length);
    if (lines.length >= 2 && c[0] > 1 && c.every((x) => x === c[0])) return { kind: "csv", ...base, note: `${c[0]} columns, split by ${word}` };
  }
  return { kind: "txt", ...base };
}

/** What the file is, from its first bytes (pass at least SNIFF_BYTES, or the whole file if it's smaller). */
export function sniff(b: Uint8Array): Sniffed {
  const head = latin(b, 0, 4096);
  const is = (kind: KindId, marker: number, extra: Partial<Sniffed> = {}): Sniffed => ({ kind, marker, ...extra });
  if (at(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return is("png", 8, b.length >= 24 ? { width: be32(b, 16), height: be32(b, 20) } : {});
  if (at(b, 0, [0xff, 0xd8, 0xff])) {
    const s = jpegSize(b);
    return is("jpg", 3, s ? { width: s[0], height: s[1] } : {});
  }
  if (/^GIF8[79]a/.test(head)) return is("gif", 6, b.length >= 10 ? { width: le16(b, 6), height: le16(b, 8) } : {});
  if (head.startsWith("RIFF")) {
    const form = head.slice(8, 12);
    if (form === "WEBP") return is("webp", 12);
    if (form === "WAVE") return is("wav", 12);
    if (form === "AVI ") return is("avi", 12);
  }
  if (head.slice(4, 8) === "ftyp") {
    const brand = head.slice(8, 12);
    const size = Math.min(be32(b, 0), 64);
    const brands = head.slice(8, Math.max(16, size));
    const kind: KindId =
      /^(heic|heix|hevc|hevx|heim|heis)$/.test(brand) || (/^(mif1|msf1)$/.test(brand) && /heic|heix|hevc/.test(brands))
        ? "heic"
        : /avif|avis/.test(brands)
          ? "avif"
          : /^(M4A |M4B |M4P )$/.test(brand)
            ? "m4a"
            : brand === "qt  "
              ? "mov"
              : "mp4";
    return is(kind, 12, { note: `Brand: ${brand.trim()}` });
  }
  if (head.startsWith("%PDF-")) return is("pdf", 5, { pdfVersion: /^%PDF-(\d\.\d)/.exec(head)?.[1] });
  if (at(b, 0, [0x50, 0x4b, 0x03, 0x04]) || at(b, 0, [0x50, 0x4b, 0x05, 0x06])) {
    const all = latin(b);
    const kind: KindId = /mimetypeapplication\/epub\+zip/.test(all)
      ? "epub"
      : /mimetypeapplication\/vnd\.oasis\.opendocument/.test(all)
        ? "odf"
        : /word\//.test(all)
          ? "docx"
          : /xl\//.test(all)
            ? "xlsx"
            : /ppt\//.test(all)
              ? "pptx"
              : /AndroidManifest\.xml|classes\.dex/.test(all)
                ? "apk"
                : /META-INF\/MANIFEST\.MF/.test(all)
                  ? "jar"
                  : "zip";
    const first = b.length > 30 ? latin(b, 30, 30 + le16(b, 26)) : "";
    return is(kind, 4, first && kind === "zip" ? { note: `First file inside: ${first}` } : {});
  }
  if (head.startsWith("Rar!\x1a\x07")) return is("rar", 6);
  if (at(b, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return is("7z", 6);
  if (at(b, 0, [0x1f, 0x8b])) return is("gz", 2);
  if (head.slice(257, 262) === "ustar") return is("tar", 0);
  if (at(b, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return is("ole", 8);
  if (head.startsWith("MZ")) return is("exe", 2);
  if (at(b, 0, [0x7f, 0x45, 0x4c, 0x46])) return is("elf", 4);
  if (at(b, 0, [0xcf, 0xfa, 0xed, 0xfe]) || at(b, 0, [0xce, 0xfa, 0xed, 0xfe]) || at(b, 0, [0xca, 0xfe, 0xba, 0xbe])) return is("macho", 4);
  if (head.startsWith("ID3")) return is("mp3", 3);
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0 && b.length > 2) return is("m4a", 2, { note: "Raw AAC audio" });
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && b.length > 2) return is("mp3", 2);
  if (head.startsWith("OggS")) return is("ogg", 4);
  if (head.startsWith("fLaC")) return is("flac", 4);
  if (at(b, 0, [0x1a, 0x45, 0xdf, 0xa3])) return is("webm", 4, /matroska/.test(head) ? { note: "Matroska video (.mkv)" } : {});
  if (head.startsWith("8BPS")) return is("psd", 4);
  if (head.startsWith("II*\0") || head.startsWith("MM\0*")) return is("tif", 4);
  if (head.startsWith("BM") && b.length >= 26 && b[14] >= 12) return is("bmp", 2, { width: le16(b, 18), height: Math.abs((le16(b, 22) << 16) >> 16) });
  if (at(b, 0, [0, 0, 1, 0]) && b[4] > 0) return is("ico", 4);
  if (at(b, 0, [0, 1, 0, 0, 0])) return is("ttf", 4);
  if (head.startsWith("OTTO")) return is("otf", 4);
  if (head.startsWith("wOFF") || head.startsWith("wOF2")) return is("woff", 4);
  if (head.startsWith("SQLite format 3\0")) return is("sqlite", 16);
  if (head.startsWith("{\\rtf")) return is("rtf", 5);
  if (head.startsWith("TABLOCK")) return is("locked", 7);
  return sniffText(b);
}

export const kindOf = (id: KindId | null): FileKind | null => (id ? KINDS[id] : null);

/** "a PNG picture", "an Excel workbook". */
export const withArticle = (name: string) => (/^([AEIOU]|M4A|MP3|MP4|SVG|SQLite|XML)/.test(name) ? "an " : "a ") + name;

export type NameCheck = "fits" | "wrong" | "none" | "disguised";

/** Does the file name fit what's inside? "disguised" is a program named like a document, as in invoice.pdf.exe. */
export function checkName(name: string, kind: FileKind | null): { check: NameCheck | null; ext: string; fakeExt?: string } {
  const parts = name.toLowerCase().split(".");
  const ext = parts.length > 1 && parts[0] !== "" ? parts[parts.length - 1] : "";
  if (!kind) return { check: null, ext };
  // "invoice.pdf.exe", or a program simply named "invoice.pdf": both are made to look harmless.
  const harmless = /^(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|mp[34]|mov|txt|csv|zip)$/;
  const fake = [parts.length > 2 ? parts[parts.length - 2] : "", ext].find((x) => harmless.test(x));
  if (kind.danger && fake) return { check: "disguised", ext, fakeExt: fake };
  if (!ext) return { check: "none", ext };
  return { check: kind.ext.includes(ext) ? "fits" : "wrong", ext };
}

/** The name with the right extension, as in "IMG_4471.heic". */
export function fixedName(name: string, kind: FileKind): string {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base}.${kind.ext.find(Boolean) ?? "bin"}`;
}
