import type { Metadata } from "next";
import { ToolLibrary } from "@/components/home/ToolLibrary";

export const metadata: Metadata = {
  title: "All image tools",
  description: "Every PurpleTab tool in one list: make images smaller, change formats, fix and edit, and make graphics. Free, and your files never leave your device.",
  alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
  return <ToolLibrary />;
}
