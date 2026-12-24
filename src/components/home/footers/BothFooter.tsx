"use client";

import { useRef } from "react";
import { HopName, ROUND } from "./HopName";
import { PaperFolder } from "./PaperFolder";
import { Foot, Say, useSteps } from "./parts";

/** The folder with the name across its front. Each time the square is back in its corner, the next paper comes out. */
export function BothFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, loop] = useSteps(box, 640);
  return (
    <Foot loop={loop}>
      <div ref={box} className="ff-row ff-both">
        <Say />
        <PaperFolder turn={Math.floor((step + 1) / ROUND)}>
          <HopName step={step} />
        </PaperFolder>
      </div>
    </Foot>
  );
}
