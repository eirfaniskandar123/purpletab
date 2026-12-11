import type { Metadata } from "next";
import { SectionPage } from "@/components/site/SectionPage";

export const metadata: Metadata = {
  title: "Data tools: CSV and JSON",
  description: "Open, clean and convert CSV and JSON files for free. Turn a CSV into JSON or SQL. Every tool runs in your browser, so your data stays private.",
  alternates: { canonical: "/data-tools" },
};

export default function Page() {
  return <SectionPage id="data" />;
}
