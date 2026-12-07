"use client";

import { ArrowRight } from "lucide-react";

/** "Choose an image" in the hero. It opens the file picker of the drop card in the wall, so the files go the same way. */
export function HeroPick() {
  return (
    <button
      type="button"
      className="pill p"
      onClick={() => {
        const zone = document.getElementById("home-drop");
        const input = zone?.querySelector<HTMLInputElement>("input[type=file]");
        zone?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        input?.click();
      }}
    >
      Choose an image <ArrowRight className="i" aria-hidden="true" />
    </button>
  );
}
