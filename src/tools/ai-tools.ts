import { BrainCircuit, Captions, type LucideIcon } from "lucide-react";
import { getTool, type ToolDef } from "@/tools/registry";

/**
 * The AI tools page and its menu. The tools themselves live in their own sections (Image, Text & code, Media), and this
 * page gathers them.
 */
export const AI_HREF = "/ai-tools";
export const AI_ICON = BrainCircuit;
export const AI_LINE = "Tools that understand your pictures and sound, right in your browser.";
/** The shorter line for the More menu and the phone menu. */
export const AI_SHORT = "Read text from pictures, enlarge photos and clean up voices.";

export const AI_TOOLS: ToolDef[] = ["text-from-picture", "upscale-image", "voice-cleanup", "remove-background"].map((slug) => getTool(slug)!);

export const AI_PLANNED: { name: string; icon: LucideIcon; line: string }[] = [{ name: "Automatic captions", icon: Captions, line: "Turn the speech in a video into captions you can edit." }];
