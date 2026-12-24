import type { Metadata } from "next";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHeader } from "@/components/home/HomeHeader";

/** The home page keeps the layout's title and description, and names its own address for search engines. */
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** The homepage: one full screen with a folder for each section, and a footer. */
export default function Home() {
  return (
    <>
      <HomeBar />
      <HomeHeader />
      <HomeFooter />
    </>
  );
}
