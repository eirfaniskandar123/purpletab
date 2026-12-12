import type { Metadata } from "next";
import { WhatsNewDoc } from "@/components/ui-library/WhatsNewDoc";
import { ogImage } from "@/lib/seo";

const title = "What's new in the LocalTab components and ui.css";
const description = "Each ui.css version and what it added, from the first release to the data table. Check your ui.css and get the updated file.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/components/whats-new" },
  openGraph: { title, description, url: "/components/whats-new", images: [ogImage("theme-builder", "What's new · LocalTab components")] },
  twitter: { card: "summary_large_image", title, description },
};

export default function Page() {
  return <WhatsNewDoc />;
}
