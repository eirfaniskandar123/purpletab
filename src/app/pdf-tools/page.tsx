import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "PDF tools",
  description: "Merge, compress and convert PDFs for free. Every tool runs in your browser, so your documents are never uploaded.",
  alternates: { canonical: "/pdf-tools" },
};

export default function Page() {
  return <FolderPage id="pdf" />;
}
