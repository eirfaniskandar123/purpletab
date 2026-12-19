import { AudioLines, BrainCircuit, Captions, ImageUpscale, type LucideIcon, ScanText } from "lucide-react";

/**
 * The AI tools menu. None of its own tools is live yet, so its page says Coming soon: it has no ads, asks search
 * engines not to list it and isn't in the sitemap. Change that when the first of these tools goes live.
 */
export const AI_HREF = "/ai-tools";
export const AI_ICON = BrainCircuit;
export const AI_LINE = "Tools that understand your pictures, sound and video, right in your browser.";

export const AI_PLANNED: { name: string; icon: LucideIcon; line: string }[] = [
  { name: "Text from a picture", icon: ScanText, line: "Copy the words out of a photo, a scan or a screenshot." },
  { name: "Upscale image", icon: ImageUpscale, line: "Make a small photo larger without it going soft." },
  { name: "Voice cleanup", icon: AudioLines, line: "Take the noise out of a recording and keep the voice." },
  { name: "Automatic captions", icon: Captions, line: "Turn the speech in a video into captions you can edit." },
];
