"use client";

import { usePathname } from "next/navigation";

/** The usual top bar and footer. The homepage has its own, so they're left out there. */
export function NotHome({ children }: { children: React.ReactNode }) {
  return usePathname() === "/" ? null : children;
}

/** The main part of a page. The homepage marks its own, between its bar and its footer. */
export function PageMain({ children }: { children: React.ReactNode }) {
  if (usePathname() === "/") return children;
  return (
    <main id="main" className="relative flex-1">
      {children}
    </main>
  );
}
