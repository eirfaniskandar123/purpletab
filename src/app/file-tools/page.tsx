import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "File tools: ZIP, checksums and encryption",
  description: "Zip and unzip files, check a download's checksum and lock files with a password, for free. Every tool runs in your browser, so your files stay private.",
  alternates: { canonical: "/file-tools" },
};

export default function Page() {
  return <FolderPage id="file" />;
}
