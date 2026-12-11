/**
 * Light and dark mode. The site follows the device until someone picks a mode with the switch,
 * and that choice is kept in this browser.
 */

export type Mode = "light" | "dark";

export const MODE_KEY = "localtab:mode";

/** Runs in <head> before the page paints, so the page never flashes the wrong mode. */
export const MODE_SCRIPT = `(function(){try{var m=localStorage.getItem("${MODE_KEY}");if(m!=="light"&&m!=="dark")m=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.classList.toggle("dark",m==="dark")}catch(e){}})();`;

/** The mode someone picked, or null when the site follows the device. */
export function savedMode(): Mode | null {
  try {
    const m = localStorage.getItem(MODE_KEY);
    return m === "light" || m === "dark" ? m : null;
  } catch {
    return null;
  }
}

/** The mode the page shows right now. */
export function currentMode(): Mode {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

/** Show a mode and remember it. */
export function setMode(mode: Mode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* storage blocked: the mode lasts for this page only */
  }
  window.dispatchEvent(new Event("localtab:mode"));
}
