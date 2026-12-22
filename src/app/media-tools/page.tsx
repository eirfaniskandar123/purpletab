import type { Metadata } from "next";
import { SectionPage } from "@/components/site/SectionPage";

export const metadata: Metadata = {
  title: "Media tools: trim, compress and convert video and audio",
  description: "Trim, compress and speed up videos, add subtitles or a logo, make them vertical, and turn sound into MP3, for free. Every tool runs in your browser, so your recordings stay on your device.",
  alternates: { canonical: "/media-tools" },
};

export default function Page() {
  return <SectionPage id="media" />;
}
