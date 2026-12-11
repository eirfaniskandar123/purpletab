import type { Metadata } from "next";
import { BootstrapHome } from "@/components/site/BootstrapHome";

export const metadata: Metadata = {
  title: "Bootstrap+",
  description: "A theme, components and icons that work together on Bootstrap 5. Make your theme once, then copy parts that already match it.",
  alternates: { canonical: "/bootstrap" },
};

export default function Page() {
  return <BootstrapHome />;
}
