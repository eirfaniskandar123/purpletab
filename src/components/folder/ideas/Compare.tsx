"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { ImageFolder } from "../ImageFolder";
import { Drawer } from "./Drawer";
import { Folders } from "./Folders";
import { Names } from "./Names";

const OPTIONS = [
  { value: "names", label: "1 Names" },
  { value: "folders", label: "2 Folders" },
  { value: "drawer", label: "3 Drawer" },
  { value: "now", label: "Now" },
] as const;
type Kind = (typeof OPTIONS)[number]["value"];
const VIEWS: Record<Kind, () => ReactNode> = { names: Names, folders: Folders, drawer: Drawer, now: ImageFolder };

/** For the preview only: the Image tools page in a few designs, with a switch. The address keeps the one that shows. */
export function Compare() {
  const [kind, setKind] = useState<Kind>("names");
  useEffect(() => {
    const read = () => {
      const k = location.hash.slice(1) as Kind;
      if (k in VIEWS) setKind(k);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const View = VIEWS[kind];
  return (
    <>
      <View key={kind} />
      <div className="fi-switch">
        <Segmented
          label="Design"
          value={kind}
          options={[...OPTIONS]}
          onChange={(k) => {
            history.replaceState(history.state, "", `#${k}`);
            scrollTo({ top: 0, behavior: "instant" });
            setKind(k);
          }}
        />
      </div>
    </>
  );
}
