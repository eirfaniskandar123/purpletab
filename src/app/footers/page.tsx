import type { Metadata } from "next";
import { IndexFooter } from "@/components/home/footers/IndexFooter";
import { NameFooter } from "@/components/home/footers/NameFooter";
import { ReceiptFooter } from "@/components/home/footers/ReceiptFooter";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHeader } from "@/components/home/HomeHeader";
import { FooterIdeas } from "./FooterIdeas";

/** Only for choosing the homepage's footer. This page goes away before a release. */
export const metadata: Metadata = { title: "Footer ideas", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <>
      <HomeHeader />
      <FooterIdeas footers={{ now: <HomeFooter />, name: <NameFooter />, receipts: <ReceiptFooter />, drawer: <IndexFooter /> }} />
    </>
  );
}
