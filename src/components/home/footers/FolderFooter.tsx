"use client";

import { useRef } from "react";
import { LogoMark } from "@/components/site/Logo";
import { PaperFolder } from "./PaperFolder";
import { Foot, Say, useSteps } from "./parts";

/** One folder at the bottom of the page. */
export function FolderFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, loop] = useSteps(box, 2600);
  return (
    <Foot loop={loop}>
      <div ref={box} className="ff-row">
        <Say />
        <PaperFolder turn={step}>
          <LogoMark size={56} />
        </PaperFolder>
      </div>
    </Foot>
  );
}
