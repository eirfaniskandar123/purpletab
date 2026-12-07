import type { Metadata } from "next";
import { UtilitiesDoc } from "@/components/ui-library/UtilitiesDoc";
import { ogImage } from "@/lib/seo";

const title = "Utility classes for Bootstrap: colour shades, text sizes, corners";
const description = "ui.css utilities for Bootstrap: ui-bg-indigo-500, ui-text-xl, ui-rounded-2xl, ui-shadow-lg, with md: versions and hover: and focus:. They read your theme.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/components/utilities" },
  openGraph: { title, description, url: "/components/utilities", images: [ogImage("theme-builder", "Utilities · PurpleTab components")] },
  twitter: { card: "summary_large_image", title, description },
};

export default function Page() {
  return <UtilitiesDoc />;
}
