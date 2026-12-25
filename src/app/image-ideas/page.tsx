import type { Metadata } from "next";
import { Compare } from "@/components/folder/ideas/Compare";
import { ImagePage } from "@/components/folder/ImagePage";

/** For the preview only, until one is chosen: the Image tools page in a few designs. */
export const metadata: Metadata = { title: "Image tools, designs to compare", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <ImagePage>
      <Compare />
    </ImagePage>
  );
}
