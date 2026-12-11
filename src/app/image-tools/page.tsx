import type { Metadata } from "next";
import { SectionPage } from "@/components/site/SectionPage";

export const metadata: Metadata = {
  title: "Image tools",
  description: "Compress, resize, convert and edit photos for free. Every tool runs in your browser, so nothing is uploaded.",
  alternates: { canonical: "/image-tools" },
};

export default function Page() {
  return <SectionPage id="image" />;
}
