"use client";

import { useEffect, useRef, useState } from "react";
import { previewCss } from "@/lib/theme-studio/kit/template";
import { uiEnhance } from "@/lib/ui-theme/ui-script";
import { showToast, wireBootstrap } from "./previewInteractions";

export interface PreviewFont {
  family: string;
  /** A weight like 700, or a range like "100 900" for a variable font. */
  faces: { weight: number | string; style: string; data: ArrayBuffer }[];
}

/** The tallest a fitted frame gets; past it, the frame scrolls inside. */
const MAX_FIT = 2400;

/** Puts the page in, then starts its scripts: ui.js (the same one people paste; the frame runs no scripts). */
function fill(d: Document, html: string, wire?: (d: Document) => void) {
  d.body.innerHTML = html;
  // The frame can't send a form or run an inline handler, and trying logs an error.
  for (const el of d.body.querySelectorAll("[data-ui-autosubmit], [onclick]")) {
    el.removeAttribute("data-ui-autosubmit");
    el.removeAttribute("onclick");
  }
  uiEnhance(d);
  wire?.(d);
}

/**
 * A real Bootstrap 5.3 page (or the user's template CSS) with the theme on top, in a sandboxed frame.
 * The frame runs no scripts; its CSS is updated from here as settings change.
 */
export function BootstrapFrame({
  title,
  body,
  themeCss,
  mode,
  templateCss,
  templateComplete,
  font,
  fit,
  minHeight = 160,
  replay = 0,
  stylesheets = [],
  wire,
}: {
  title: string;
  body: string;
  themeCss: string;
  mode: "light" | "dark";
  /** The template's own CSS; replaces standard Bootstrap (or sits on top of it when not complete). */
  templateCss?: string;
  templateComplete?: boolean;
  font?: PreviewFont | null;
  /** Grow to fit the content instead of scrolling inside. */
  fit?: boolean;
  minHeight?: number;
  /** Change this number to play the arriving messages again (alerts re-enter, the toast shows). */
  replay?: number;
  /** More CSS files from this site, after Bootstrap (DataTables' own CSS on its page). */
  stylesheets?: string[];
  /** Makes an example work by itself, like the data table's pages. Runs each time the body is put in. */
  wire?: (d: Document) => void;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(0);
  const [height, setHeight] = useState(minHeight);
  const bodyRef = useRef(body);
  bodyRef.current = body;
  const wireRef = useRef(wire);
  wireRef.current = wire;

  // The document only changes when the base CSS changes; everything else is updated in place.
  const base = templateCss
    ? `${templateComplete ? "" : '<link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css">'}<style>${previewCss(templateCss)}</style>`
    : '<link rel="stylesheet" href="/vendor/bootstrap/bootstrap.min.css">';
  // A frame that grows to fit its content can't also have content as tall as the frame (100vh):
  // each grow makes 100vh taller, and the page grows forever. Full-screen heights don't apply here.
  const fitCss = fit ? ".ui-shell,.ui-auth,.min-vh-100{min-height:0!important}.vh-100{height:auto!important}" : "";
  const srcDoc = `<!doctype html><html data-bs-theme="light"><head><meta charset="utf-8"><link rel="stylesheet" href="/vendor/fonts/fonts.css">${base}${stylesheets.map((h) => `<link rel="stylesheet" href="${h}">`).join("")}<style id="pt"></style><style>body{transition:background-color .2s}${fitCss}</style></head><body></body></html>`;

  const setup = useRef<WeakSet<Document>>(new WeakSet());
  const onLoad = () => {
    const d = ref.current?.contentDocument;
    // Our document has the #pt style; the frame's first blank document doesn't.
    if (!d?.body || !d.getElementById("pt") || setup.current.has(d)) return;
    setup.current.add(d);
    // Nothing in the preview should navigate or submit. Everything else (menus, tick boxes) must keep working.
    d.addEventListener("click", (e) => {
      if ((e.target as Element).closest?.("a,button,input[type=submit],input[type=image]")) e.preventDefault();
    });
    // Enter in a field would try to submit, which the sandbox refuses with a console error.
    d.addEventListener("keydown", (e) => {
      const field = (e.target as Element).closest?.("input:not([type=submit]):not([type=image]):not([type=button]), select");
      if (e.key === "Enter" && field?.closest("form")) e.preventDefault();
    });
    d.addEventListener("submit", (e) => e.preventDefault());
    fill(d, bodyRef.current, wireRef.current);
    wireBootstrap(d);
    setReady((n) => n + 1);
  };

  // The page is rendered on the server, so the frame can finish loading before React listens for "load".
  useEffect(() => {
    if (ref.current?.contentDocument?.readyState === "complete") onLoad();
     
  }, []);

  useEffect(() => {
    const d = ref.current?.contentDocument;
    if (!ready || !d?.body) return;
    fill(d, body, wireRef.current);
  }, [body, ready]);

  useEffect(() => {
    const d = ref.current?.contentDocument;
    if (!replay || !ready || !d?.body) return;
    // Putting the page back makes its alerts arrive again; then the toast shows.
    fill(d, bodyRef.current, wireRef.current);
    showToast(d, d.querySelector("[data-pt-replay]"));
  }, [replay, ready]);

  useEffect(() => {
    const d = ref.current?.contentDocument;
    if (!ready || !d) return;
    const style = d.getElementById("pt");
    if (style) style.textContent = themeCss;
    d.documentElement.setAttribute("data-bs-theme", mode);
  }, [themeCss, mode, ready]);

  useEffect(() => {
    const f = ref.current;
    const d = f?.contentDocument;
    const w = f?.contentWindow as (Window & typeof globalThis) | null;
    if (!ready || !d || !w || !font) return;
    const added: FontFace[] = [];
    for (const face of font.faces) {
      try {
        const ff = new w.FontFace(font.family, face.data.slice(0), { weight: String(face.weight), style: face.style });
        d.fonts.add(ff);
        added.push(ff);
        void ff.load().catch(() => undefined);
      } catch {
        /* a font file the browser can't read: the preview falls back to the next font */
      }
    }
    return () => added.forEach((ff) => d.fonts.delete(ff));
  }, [font, ready]);

  useEffect(() => {
    const d = ref.current?.contentDocument;
    if (!fit || !ready || !d?.body) return;
    // The cap is a backstop for anything else sized by the frame's own height (vh in a template's CSS).
    const ro = new ResizeObserver(() => setHeight(Math.min(MAX_FIT, Math.max(minHeight, Math.ceil(d.body.getBoundingClientRect().height)))));
    ro.observe(d.body);
    return () => ro.disconnect();
  }, [fit, ready, minHeight]);

  return (
    <iframe
      ref={ref}
      title={title}
      srcDoc={srcDoc}
      onLoad={onLoad}
      sandbox="allow-same-origin"
      className="block w-full border-0 bg-white"
      style={{ height: fit ? height : "100%", minHeight }}
    />
  );
}
