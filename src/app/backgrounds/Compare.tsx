"use client";

import { useState } from "react";
import { Behind, type BehindKind } from "@/components/home/behind/Behind";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHeader } from "@/components/home/HomeHeader";
import { Segmented } from "@/components/ui/segmented";

const OPTIONS: { value: BehindKind | "plain"; label: string }[] = [
  { value: "lines", label: "Folder lines" },
  { value: "pixels", label: "Pixels" },
  { value: "picture", label: "Picture" },
  { value: "plain", label: "Now" },
];

/** The real homepage with a switch for what is behind the folders. */
export function Compare() {
  const [kind, setKind] = useState<BehindKind | "plain">("lines");
  return (
    <>
      <HomeBar />
      <HomeHeader behind={kind === "plain" ? undefined : (open) => <Behind kind={kind} open={open} />} />
      <HomeFooter />
      {/* Room for the switch, so it doesn't cover the last line. */}
      <div className="h-16 min-[1180px]:hidden" />
      <div className="fixed inset-x-2 bottom-3 z-[60] mx-auto max-w-[420px] rounded-xl border border-border bg-card p-1 shadow-2xl min-[1180px]:bottom-auto min-[1180px]:left-[19%] min-[1180px]:right-auto min-[1180px]:top-[10px] min-[1180px]:w-[400px]">
        <Segmented label="Background" value={kind} options={OPTIONS} onChange={setKind} />
      </div>
    </>
  );
}
