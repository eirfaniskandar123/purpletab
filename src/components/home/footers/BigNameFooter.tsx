"use client";

import { useRef } from "react";
import { HopName } from "./HopName";
import { Foot, Say, useSteps } from "./parts";

/** The name across the whole page. */
export function BigNameFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, loop] = useSteps(box, 820);
  return (
    <Foot loop={loop}>
      <div ref={box} className="bn">
        <Say />
        <HopName step={step} />
      </div>
    </Foot>
  );
}
