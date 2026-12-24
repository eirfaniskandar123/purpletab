import type { Metadata } from "next";
import { Compare } from "./Compare";

/** For the preview only, until one is chosen: the homepage with three backgrounds to compare. */
export const metadata: Metadata = { title: "Backgrounds", robots: { index: false, follow: false } };

export default function Backgrounds() {
  return <Compare />;
}
