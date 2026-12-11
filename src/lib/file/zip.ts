import JSZip from "jszip";

/** Files that are already compressed. Compressing them again wastes time and saves nothing. */
const PACKED = new Set(
  "jpg jpeg png gif webp avif heic heif mp4 mov m4v mkv webm avi mp3 m4a aac ogg opus flac zip gz tgz bz2 xz 7z rar zst docx xlsx pptx odt ods odp epub apk jar woff woff2".split(" "),
);

export const ZIP_MAX = 1024 * 1024 * 1024;

export function isPacked(name: string): boolean {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return PACKED.has(ext);
}

// The DOS code page that old Windows zip tools used for names (bytes 128 to 255).
const CP437 =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";

/** Names in old zips aren't marked as UTF-8. Read them as UTF-8 when they are valid, else as DOS text. */
export function decodeName(bytes: Uint8Array | number[] | string[]): string {
  const b = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes as ArrayLike<number>, (x) => Number(x));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    return Array.from(b, (x) => (x < 128 ? String.fromCharCode(x) : CP437[x - 128])).join("");
  }
}

/** "photo.jpg" twice becomes "photo.jpg" and "photo (2).jpg". */
export function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => {
    let n = name;
    const dot = name.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    for (let k = 2; seen.has(n.toLowerCase()); k++) n = `${stem} (${k})${ext}`;
    seen.add(n.toLowerCase());
    return n;
  });
}

export async function makeZip(files: { name: string; data: Blob | Uint8Array }[], onProgress?: (percent: number) => void): Promise<Blob> {
  const zip = new JSZip();
  const names = uniqueNames(files.map((f) => f.name));
  files.forEach((f, i) => zip.file(names[i], f.data, { compression: isPacked(names[i]) ? "STORE" : "DEFLATE" }));
  return zip.generateAsync({ type: "blob", compressionOptions: { level: 6 } }, (m) => onProgress?.(m.percent));
}

export interface ZipEntry {
  path: string;
  size: number;
  date: Date;
  file: JSZip.JSZipObject;
}

export class ZipError extends Error {
  constructor(public reason: "encrypted" | "broken") {
    super(
      reason === "encrypted"
        ? "This ZIP is locked with a password, and this tool can't open locked ZIPs. Open it with 7-Zip or the app that made it."
        : "This file can't be opened as a ZIP. It may be damaged, cut short by a download, or a different kind of archive such as RAR or 7z.",
    );
  }
}

/** Lists the files in a zip without unpacking them. */
export async function openZip(data: Blob | Uint8Array | ArrayBuffer): Promise<ZipEntry[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data, { decodeFileName: decodeName });
  } catch (e) {
    throw new ZipError(/encrypt/i.test(String(e)) ? "encrypted" : "broken");
  }
  const out: ZipEntry[] = [];
  zip.forEach((path, file) => {
    if (file.dir) return;
    // The size is read from the zip's own list, so nothing is unpacked yet.
    const size = (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    out.push({ path, size, date: file.date, file });
  });
  return out.sort((a, b) => a.path.localeCompare(b.path, "en", { numeric: true }));
}
