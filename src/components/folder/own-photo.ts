import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";

/** A visitor's photo, ready to stand on the papers. */
export interface OwnPhoto {
  /** A small copy, as an address in this tab. Release it with URL.revokeObjectURL. */
  url: string;
  /** Sixteen by twelve dots, for the squares of Blur & pixelate. */
  dots: string;
  /** It has see-through parts, so it needs no cutting out. */
  clear: boolean;
}

/** Small enough for the papers. The tools get the file itself. */
const SIDE = 560;

export async function readPhoto(file: File): Promise<OwnPhoto> {
  const big = await fileToCanvas(file, SIDE);
  const small = document.createElement("canvas");
  small.width = 16;
  small.height = 12;
  const x = small.getContext("2d", { willReadFrequently: true })!;
  const k = Math.max(16 / big.width, 12 / big.height);
  x.drawImage(big, (16 - big.width * k) / 2, (12 - big.height * k) / 2, big.width * k, big.height * k);
  const { data } = x.getImageData(0, 0, 16, 12);
  const clear = data.some((v, i) => i % 4 === 3 && v < 200);
  const blob = await canvasToBlob(big, clear ? "image/png" : "image/jpeg", 0.85);
  return { url: URL.createObjectURL(blob), dots: small.toDataURL(), clear };
}
