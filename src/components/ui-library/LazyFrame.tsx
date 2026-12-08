"use client";

import { useEffect, useRef, useState } from "react";
import { BootstrapFrame, type PreviewFont } from "./BootstrapFrame";

export interface PreviewTheme {
  css: string;
  mode: "light" | "dark";
  font?: PreviewFont | null;
}

/** The top bar runs edge to edge; everything else gets some room around it. */
export const previewBody = (html: string) => (/^<nav class="navbar/.test(html) ? html : `<div class="p-4">${html}</div>`);

/** A preview frame that only loads when it scrolls near the screen, so pages with many previews stay fast. */
export function LazyFrame({
  title,
  html,
  theme,
  minHeight = 96,
  stylesheets,
  replay,
  wire,
}: {
  title: string;
  html: string;
  theme: PreviewTheme;
  minHeight?: number;
  stylesheets?: string[];
  /** Change it to draw the preview again (the Reload button). */
  replay?: number;
  /** Makes the example work by itself (see BootstrapFrame). */
  wire?: (d: Document) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || show) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setShow(true), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [show]);
  return (
    <div ref={ref} style={{ minHeight }}>
      {show && <BootstrapFrame title={title} body={previewBody(html)} themeCss={theme.css} mode={theme.mode} font={theme.font} fit minHeight={minHeight} stylesheets={stylesheets} replay={replay} wire={wire} />}
    </div>
  );
}
