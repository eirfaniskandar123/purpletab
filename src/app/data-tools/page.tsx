import type { Metadata } from "next";
import { SectionPage } from "@/components/site/SectionPage";

export const metadata: Metadata = {
  title: "Free Excel tools online, plus CSV and JSON",
  description: "Combine, split, compare and clean Excel files for free, turn a PDF into a spreadsheet, and convert CSV and JSON. Every tool runs in your browser, so your data stays private.",
  alternates: { canonical: "/data-tools" },
};

export default function Page() {
  return <SectionPage id="data" />;
}
