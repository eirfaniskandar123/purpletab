import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "Creator tools: link cleaner, UTM builder, WhatsApp links and fancy text",
  description: "Free tools for sharing online: clean and tag links, make WhatsApp, email and calendar links, fancy text, thumbnails and carousels, plan your feed, and size pictures and video for posts. Everything runs in your browser.",
  alternates: { canonical: "/creator-tools" },
};

export default function Page() {
  return <FolderPage id="creator" />;
}
