import type { Metadata } from "next";
import { BigNameFooter } from "@/components/home/footers/BigNameFooter";
import { BothFooter } from "@/components/home/footers/BothFooter";
import { FolderFooter } from "@/components/home/footers/FolderFooter";
import { HomeHeader } from "@/components/home/HomeHeader";
import { FooterIdeas } from "./FooterIdeas";

/** Only for choosing the homepage's footer. This page goes away before a release. */
export const metadata: Metadata = { title: "Footer ideas", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <>
      <HomeHeader />
      <FooterIdeas footers={{ folder: <FolderFooter />, name: <BigNameFooter />, both: <BothFooter /> }} />
    </>
  );
}
