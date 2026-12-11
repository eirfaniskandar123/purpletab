import type { Metadata } from "next";
import { SectionPage } from "@/components/site/SectionPage";

export const metadata: Metadata = {
  title: "Text & code tools",
  description: "Count words, change case, make passwords and format JSON for free. Every tool runs in your browser, so your text stays private.",
  alternates: { canonical: "/text-tools" },
};

export default function Page() {
  return <SectionPage id="text" />;
}
