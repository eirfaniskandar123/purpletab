import { fileType } from "@/lib/image/decode";
import { isAnimatedGif, sniffImage } from "@/lib/image/sniff";
import { acceptLabel, typeName } from "./Dropzone";

/**
 * Whether a tool can use an image. Goes by the file's name first, then by what its bytes really are, so a GIF renamed
 * .png is turned away from a tool that doesn't take GIFs.
 */
export type ImageVerdict =
  | { ok: true; file: File; note?: string }
  | { ok: false; file: File; really?: string };

export async function checkImage(file: File, accept: string[]): Promise<ImageVerdict> {
  const said = fileType(file);
  if (!accept.includes(said)) return { ok: false, file };
  const real = await sniffImage(file).catch(() => null);
  // When the bytes aren't a type we know, the decoder decides, and the tool says it couldn't read the image.
  if (!real || real === said || (real === "image/heic" && said === "image/heif")) return withNote(file, accept);
  if (!accept.includes(real)) return { ok: false, file, really: typeName(real) };
  // It's another type this tool takes: use it as what it really is, so the right output format is picked.
  return withNote(new File([file], file.name, { type: real, lastModified: file.lastModified }), accept);
}

async function withNote(file: File, accept: string[]): Promise<ImageVerdict> {
  if (fileType(file) === "image/gif" && accept.includes("image/gif") && (await isAnimatedGif(file).catch(() => false)))
    return { ok: true, file, note: `${file.name}: this GIF moves, so only its first frame is used` };
  return { ok: true, file };
}

/** "photo.png: it's really a GIF file, and this tool takes JPG, PNG", for lists of skipped files. */
export function skippedText(v: Extract<ImageVerdict, { ok: false }>, accept: string[]): string {
  return `${v.file.name}: ${v.really ? `it's really a ${v.really} file, and this` : "this"} tool takes ${acceptLabel(accept)}`;
}

/** The same as a sentence, for tools that take one image. */
export function refusedText(v: Extract<ImageVerdict, { ok: false }>, accept: string[]): string {
  return `${v.file.name} can't be used here. ${v.really ? `It's really a ${v.really} file, and this` : "This"} tool takes ${acceptLabel(accept)}.`;
}

/** Checks several images at once, in order. */
export async function checkImages(files: File[], accept: string[]) {
  const verdicts = await Promise.all(files.map((f) => checkImage(f, accept)));
  const ok: File[] = [];
  const skipped: string[] = [];
  const notes: string[] = [];
  for (const v of verdicts) {
    if (v.ok) {
      ok.push(v.file);
      if (v.note) notes.push(v.note);
    } else skipped.push(skippedText(v, accept));
  }
  return { ok, skipped, notes };
}
