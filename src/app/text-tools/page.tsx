import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "Text & code tools",
  description: "Count words, change case, make passwords and format JSON for free. Every tool runs in your browser, so your text stays private.",
  alternates: { canonical: "/text-tools" },
};

export default function Page() {
  return <FolderPage id="text" />;
}
