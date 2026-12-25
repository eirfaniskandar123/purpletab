import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "Design tools",
  description: "Colour palettes, CSS effects, patterns, favicons and graphics for free. Every tool runs in your browser.",
  alternates: { canonical: "/design-tools" },
};

export default function Page() {
  return <FolderPage id="design" />;
}
