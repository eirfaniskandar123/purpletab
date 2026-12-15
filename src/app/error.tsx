"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/**
 * Shown in place of a page that crashed, inside the navbar and footer. When the crash comes from a tab that was opened
 * before a release, the page loads itself again once to get the new version.
 */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  const stale = isStaleBuildError(error);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (stale && reloadOnce()) setReloading(true);
    else console.error(error);
  }, [error, stale]);

  if (reloading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center text-muted-foreground" role="status">
        Loading the latest version…
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center" role="alert">
      <span className="grid size-16 place-items-center rounded-full bg-accent text-accent-foreground">
        {stale ? <RefreshCw aria-hidden="true" className="size-7" /> : <TriangleAlert aria-hidden="true" className="size-7" />}
      </span>
      <h1 className="text-3xl font-semibold tracking-tight">{stale ? "LocalTab was just updated" : "This page didn't load"}</h1>
      <p className="text-muted-foreground">
        {stale
          ? "This tab was opened before the update. Reload the page to get the new version."
          : "Something went wrong while loading this page. Reload it to try again."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Button onClick={() => location.reload()}>Reload page</Button>
        <Link href="/" className="font-medium text-primary hover:underline">
          Go to all tools
        </Link>
      </div>
      {/* So a screenshot of this screen says what went wrong. */}
      <details className="mt-4 max-w-full text-left text-xs text-muted-foreground">
        <summary className="cursor-pointer text-center">Details</summary>
        <p className="mt-2 break-words font-mono">
          {error.name}: {error.message}
          {error.digest ? ` (${error.digest})` : ""}
        </p>
      </details>
    </div>
  );
}
