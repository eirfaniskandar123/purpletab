"use client";

import { useEffect, useState } from "react";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/**
 * The last resort, when the page around everything (navbar, footer) crashed. It replaces the whole page, so the site's
 * styles may be missing: it carries its own. Like the page error screen, it reloads once after a release.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const stale = isStaleBuildError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (stale && reloadOnce()) setReloading(true);
    else console.error(error);
  }, [error, stale]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#f4f5f7", color: "#0f1115" }}>
        <style>{`@media (prefers-color-scheme: dark) { body { background: #0f1115 !important; color: #f4f5f7 !important; } }`}</style>
        <main style={{ maxWidth: 480, padding: 24, textAlign: "center" }} role={reloading ? "status" : "alert"}>
          {reloading ? (
            <p>Loading the latest version…</p>
          ) : (
            <>
              <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>{stale ? "LocalTab was just updated" : "This page didn't load"}</h1>
              <p style={{ opacity: 0.75, margin: "0 0 24px" }}>
                {stale ? "This tab was opened before the update. Reload the page to get the new version." : "Something went wrong while loading this page. Reload it to try again."}
              </p>
              <button
                type="button"
                onClick={() => location.reload()}
                style={{ font: "inherit", fontWeight: 600, padding: "12px 18px", borderRadius: 8, border: 0, background: "#f25a18", color: "#0f1115", cursor: "pointer" }}
              >
                Reload page
              </button>
            </>
          )}
        </main>
      </body>
    </html>
  );
}
