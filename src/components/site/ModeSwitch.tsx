"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { currentMode, type Mode, savedMode, setMode } from "@/lib/mode";
import { cn } from "@/lib/utils";

/** Light or dark. Follows the device until it's clicked, then keeps the choice in this browser. */
export function ModeSwitch({ className }: { className?: string }) {
  const [mode, setShown] = useState<Mode | null>(null);
  useEffect(() => {
    setShown(currentMode());
    const media = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      if (savedMode()) return;
      document.documentElement.classList.toggle("dark", media.matches);
      setShown(currentMode());
    };
    const sync = () => setShown(currentMode());
    media.addEventListener("change", follow);
    window.addEventListener("localtab:mode", sync);
    return () => {
      media.removeEventListener("change", follow);
      window.removeEventListener("localtab:mode", sync);
    };
  }, []);
  const next: Mode = mode === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={cn("grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", className)}
    >
      {mode === "dark" ? <Sun className="size-4.5" aria-hidden="true" /> : <Moon className="size-4.5" aria-hidden="true" />}
    </button>
  );
}
