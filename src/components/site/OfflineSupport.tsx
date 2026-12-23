"use client";

import { useEffect } from "react";

/** Registers the service worker, so tools that were opened before still work without a connection. Shows nothing. */
export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline support is optional */
      });
    }
  }, []);
  return null;
}
