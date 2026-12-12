import { useEffect, useRef } from "react";
import { decodeText } from "@/lib/data/csv";
import { clearHandoff, readHandoff } from "./handoff";

/** Files passed in from another page (a drop zone on the home or section pages, or "Continue with"), taken once. */
export function useHandoff(add: (files: File[]) => void) {
  const took = useRef(false);
  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const handed = readHandoff();
    if (handed.length) {
      clearHandoff();
      add(handed);
    }
  }, [add]);
}

/** The same for tools that work on typed text: the file's text goes in the box. */
export function useHandoffText(setText: (text: string) => void) {
  useHandoff(async ([file]) => setText(decodeText(await file.arrayBuffer()).text));
}
