// @ts-check
/**
 * Security headers, caching and redirects for the whole site, in one place.
 * - On Cloudflare: scripts/write-site-files.mjs turns these into public/_headers and public/_redirects before every build.
 *   Cloudflare applies rules in file order. When two rules set the same header, it joins the values with a comma,
 *   so a narrower rule removes the header first ("! Name") and then sets its own value.
 * - In `next dev`: next.config.ts serves the same headers and redirects.
 */

/** Google AdSense: the script, ad frames, ad images and measurement requests. */
const ADS_SCRIPT = [
  "https://pagead2.googlesyndication.com",
  "https://*.googlesyndication.com",
  "https://*.google.com",
  "https://*.gstatic.com",
  "https://*.adtrafficquality.google",
  "https://www.googletagservices.com",
  "https://*.doubleclick.net",
];
const ADS_FRAME = ["https://*.doubleclick.net", "https://*.googlesyndication.com", "https://*.google.com", "https://*.adtrafficquality.google"];
const ADS_CONNECT = ["https://*.google.com", "https://*.googlesyndication.com", "https://*.doubleclick.net", "https://*.adtrafficquality.google"];
/** Cloudflare Web Analytics: the beacon script, and where a manually added beacon reports (an automatic one reports to this site). */
const ANALYTICS_SCRIPT = ["https://static.cloudflareinsights.com"];
const ANALYTICS_CONNECT = ["https://cloudflareinsights.com"];
/** Crossref: the Citation generator sends a DOI (and nothing else) here to look a paper up. */
const LOOKUP_CONNECT = ["https://api.crossref.org"];

/**
 * Content Security Policy. Your files are processed on your device and only ever exist as data: or blob: URLs.
 * @param {boolean} dev `next dev` needs eval for fast refresh, and runs on http.
 */
export function contentSecurityPolicy(dev = false) {
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' lets WebAssembly run (qpdf in Protect & unlock PDF, PDF.js decoders). It doesn't allow JavaScript eval.
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""} ${[...ADS_SCRIPT, ...ANALYTICS_SCRIPT].join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    // The media tools play your own videos and sounds back to you.
    "media-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self' data: blob: ${[...ADS_CONNECT, ...ANALYTICS_CONNECT, ...LOOKUP_CONNECT].join(" ")}`,
    `frame-src ${ADS_FRAME.join(" ")}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** No page may use the camera, microphone or location. Ads can't either. */
export const PERMISSIONS = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()";
/** The recorder is the only page that may ask for the camera, microphone and screen. Ads on it still can't. */
export const RECORDER_PERMISSIONS =
  "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=(), interest-cohort=()";

/** @typedef {{ path: string; remove?: string[]; headers: [string, string][] }} HeaderRule */

/**
 * The header rules, in the order Cloudflare applies them. Paths use Cloudflare's `*` splat.
 * Cache-Control is only ever set per path: on "/*" it would be joined with the narrower rules' values.
 * @param {boolean} dev
 * @returns {HeaderRule[]}
 */
export function headerRules(dev = false) {
  const year = "public, max-age=31536000, immutable";
  const hour = "public, max-age=3600, stale-while-revalidate=86400";
  return [
    {
      path: "/*",
      headers: [
        ["Content-Security-Policy", contentSecurityPolicy(dev)],
        ["X-Content-Type-Options", "nosniff"],
        ["X-Frame-Options", "DENY"],
        ["Referrer-Policy", "strict-origin-when-cross-origin"],
        ["Permissions-Policy", PERMISSIONS],
        ["Cross-Origin-Opener-Policy", "same-origin-allow-popups"],
        ["Strict-Transport-Security", "max-age=63072000; includeSubDomains"],
      ],
    },
    { path: "/screen-recorder", remove: ["Permissions-Policy"], headers: [["Permissions-Policy", RECORDER_PERMISSIONS]] },
    // Build files have a new name with every release.
    { path: "/_next/static/*", headers: [["Cache-Control", year]] },
    // The icon data's file names have the Phosphor version in them, so they never change.
    { path: "/phosphor/phosphor-*", headers: [["Cache-Control", year]] },
    // The AI files' names have the engine's version or the model's version in them, so they never change.
    { path: "/ai/*", headers: [["Cache-Control", year]] },
    // The PDF fonts live in a numbered folder, so a new version gets a new address.
    { path: "/vendor/pdf-fonts-1/*", headers: [["Cache-Control", year]] },
    // The Equation editor's files: the folder names have the versions in them.
    { path: "/vendor/mathjax-*", headers: [["Cache-Control", year]] },
    { path: "/vendor/mathlive-*", headers: [["Cache-Control", year]] },
    // The service worker must be checked on every visit, so updates arrive straight away.
    { path: "/sw.js", headers: [["Cache-Control", "no-cache, no-store, must-revalidate"]] },
    ...["/ui.css", "/ui.js", "/ui.min.css", "/ui.min.js"].map((path) => ({ path, headers: /** @type {[string, string][]} */ ([["Cache-Control", hour]]) })),
  ];
}

/** Old addresses that moved for good. */
export const REDIRECTS = [{ from: "/theme-studio", to: "/theme-builder" }];

const NOTE = "# Written by scripts/write-site-files.mjs from src/lib/site-headers.mjs before every build. Don't edit by hand.";

/** Cloudflare's _headers file. */
export function headersFile() {
  const blocks = headerRules().map((r) =>
    [r.path, ...(r.remove ?? []).map((name) => `  ! ${name}`), ...r.headers.map(([name, value]) => `  ${name}: ${value}`)].join("\n"),
  );
  return `${NOTE}\n\n${blocks.join("\n\n")}\n`;
}

/** Cloudflare's _redirects file. 301: moved for good, so search engines move the page's ranking too. */
export function redirectsFile() {
  return `${NOTE}\n${REDIRECTS.map((r) => `${r.from} ${r.to} 301`).join("\n")}\n`;
}
