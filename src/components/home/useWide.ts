"use client";

import { useSyncExternalStore } from "react";
import { WIDE } from "./folders";

const onWide = (changed: () => void) => {
  const m = matchMedia(WIDE);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
};

/** Whether the folders stand side by side. False until the page is running. */
export const useWide = () =>
  useSyncExternalStore(
    onWide,
    () => matchMedia(WIDE).matches,
    () => false,
  );
