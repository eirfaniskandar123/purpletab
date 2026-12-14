# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Report them privately to the All-in Tools maintainers using GitHub's "Report a vulnerability" (private security advisory) on this repository. Include steps to reproduce. We aim to reply within 5 working days.

## Security model

- **No server-side processing.** Files are decoded, rendered and encoded in the browser (Canvas API, OffscreenCanvas in a same-origin Web Worker). There is no upload endpoint, API route, database or secret in this project, and every page is built as static HTML.
- **Untrusted files** are only loaded through `<img>` elements. SVGs loaded this way cannot run scripts or fetch external resources. Uploaded content is never inserted into the page as HTML.
- **Strict HTTP headers** (`src/lib/site-headers.mjs`, written to Cloudflare's `_headers` file at build time):
  - Content-Security-Policy: own origin plus **Google AdSense** (script, ad frames, ad images, measurement) and **Cloudflare Web Analytics** (its beacon script and reports) only, `object-src 'none'`, `frame-ancestors 'none'`
  - X-Frame-Options DENY, X-Content-Type-Options nosniff
  - Referrer-Policy, Permissions-Policy (camera, microphone, geolocation and others disabled)
  - Cross-Origin-Opener-Policy (`same-origin-allow-popups`, so ad clicks can open new tabs), HSTS
  - The `X-Powered-By` header is removed
- **Local storage** holds only the user's own recent images (Icon Refactor) and saved themes (Theme Builder, and older Theme Studio themes), on their own device.
- **Files opened in Theme Builder** (a template's CSS, your own CSS, a ui.css or a purpletab-theme.json) are read in the browser and only scanned for values. Every value is checked before it goes into the CSS (`cleanSettings`), and the theme name can't end the file's comment. Nothing is evaluated or inserted as HTML.
- **Structured data** (JSON-LD on tool pages) is built from the static tool registry at build time, with `<` escaped.
- **Advertising:** Google AdSense runs in its own iframes and never has access to the user's images, which exist only as in-memory `data:`/`blob:` URLs. Ad spots are fixed and labelled, and render nothing until their ad unit ID is configured.
- **Dependencies** are checked with `npm audit` (0 known vulnerabilities at release). PostCSS is pinned to a patched version via `overrides` in `package.json`.

See [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) for the full pre-release review.
