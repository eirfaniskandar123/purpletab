import type { ReactNode } from "react";
import { PDF_ART } from "./pdf";
import { PHOTO_ART } from "./photo";

/** The picture of each tool, by its address. A tool in two folders has one picture, in the colours of the folder it shows in. */
export const ART: Record<string, ReactNode> = { ...PHOTO_ART, ...PDF_ART };
