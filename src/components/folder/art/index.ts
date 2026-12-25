import type { ReactNode } from "react";
import { CREATOR_ART } from "./creator";
import { DATA_ART } from "./data";
import { DESIGN_ART } from "./design";
import { FILE_ART } from "./file";
import { MEDIA_ART } from "./media";
import { PDF_ART } from "./pdf";
import { PHOTO_ART } from "./photo";
import { RESEARCH_ART } from "./research";
import { TEXT_ART } from "./text";

/** The picture of each tool, by its address. A tool in two folders has one picture, in the colours of the folder it shows in. */
export const ART: Record<string, ReactNode> = { ...PHOTO_ART, ...PDF_ART, ...DESIGN_ART, ...CREATOR_ART, ...DATA_ART, ...TEXT_ART, ...FILE_ART, ...MEDIA_ART, ...RESEARCH_ART };
