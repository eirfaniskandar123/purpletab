import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";

export const metadata: Metadata = {
  title: "Research tools: statistics calculator, sample size and random groups",
  description: "Free tools for students and researchers: work out a sample size, split people into random groups, and get averages, spread, quartiles and t tests from your numbers. Everything runs in your browser.",
  alternates: { canonical: "/research-tools" },
};

export default function Page() {
  return <FolderPage id="research" />;
}
