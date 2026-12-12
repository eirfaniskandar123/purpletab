import type { Metadata } from "next";
import { ToolLibrary } from "@/components/home/ToolLibrary";

export const metadata: Metadata = {
  title: "All tools",
  description: "Every LocalTab tool in one list, for images, PDFs, video, data, text and code. All free, and your files never leave your device.",
  alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
  return <ToolLibrary />;
}
