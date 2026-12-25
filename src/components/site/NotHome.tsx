"use client";

import { usePathname } from "next/navigation";

/** Pages with the homepage's bar and footer. They bring their own, and mark their main part between the two. */
const OWN = ["/", ...["image", "pdf", "design", "creator", "ai", "data", "text", "file", "media", "research"].map((id) => `/${id}-tools`)];

/** The usual top bar and footer, on every other page. */
export function NotHome({ children }: { children: React.ReactNode }) {
  return OWN.includes(usePathname()) ? null : children;
}

/** The main part of a page. */
export function PageMain({ children }: { children: React.ReactNode }) {
  if (OWN.includes(usePathname())) return children;
  return (
    <main id="main" className="relative flex-1">
      {children}
    </main>
  );
}
