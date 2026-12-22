# Pre-release security, privacy and legal review

**Date:** 27 November 2026 · **Version:** 0.1.0 · **Scope:** the whole repository and the Vercel deployment configuration.

## Summary

| Area | Result |
| --- | --- |
| Dependency vulnerabilities | ✅ `npm audit`: 0 vulnerabilities (after the fix below) |
| Secrets in repository | ✅ None. No env vars, API keys or tokens are needed or committed (`.env*` is git-ignored) |
| Server attack surface | ✅ None. The site is fully static, with no API routes, server actions or database |
| File upload handling | ✅ Processed client-side only. Type and size limits apply. SVG is sandboxed in `<img>` |
| XSS | ✅ No `dangerouslySetInnerHTML`, `innerHTML` or `eval`. User strings are rendered as text by React |
| HTTP security headers | ✅ CSP, XFO, nosniff, Referrer-Policy, Permissions-Policy, COOP, HSTS; X-Powered-By removed |
| Privacy | ✅ No uploads. The only third party is Google AdSense (cookies for ads, with EEA/UK consent via Google's CMP). Disclosed in the Privacy Policy at `/privacy` |
| Terms | ✅ Terms of Use at `/terms`: user content responsibility, acceptable use, no warranty, liability limit, trademarks |
| Licensing | ✅ MIT `LICENSE`. All dependencies are MIT/ISC compatible (JSZip used under MIT). `THIRD_PARTY_NOTICES.md` |
| Trademarks | ✅ Apple/Google marks used descriptively only, with a non-affiliation disclaimer. Sample logo is original |

## Findings and fixes

### 1. PostCSS advisories (high, build-time): **fixed**

`next@15.5.29` bundled `postcss@8.4.31`, which has GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp and GHSA-r28c-9q8g-f849. The risk applies only to processing attacker-controlled CSS at build time, which this project never does. It was still fixed by adding `"overrides": { "postcss": "^8.5.33" }`; there are no breaking changes and the build was verified.

### 2. Missing security headers: **fixed**

Added in `next.config.ts`:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; worker-src 'self' blob:;
  object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

`'unsafe-inline'` for scripts is required by Next.js's inline bootstrap on a statically rendered page. Because the app has no user-controlled HTML sinks, the residual risk is low. Moving to nonce-based CSP would require dynamic rendering (see Recommendations).

### 3. SVG uploads: **reviewed, safe**

- SVG text is parsed with `DOMParser` only to read and set `width`/`height`. The parsed document is never attached to the page.
- The SVG is then displayed and rasterised only through `<img src="data:image/svg+xml,…">`. Browsers run SVG images in a restricted mode: no scripts, no external requests.
- Exported `.svg` files embed the user's own image as a data URI inside `<image>`, which is also loaded in image mode.

### 4. Resource exhaustion: **acceptable**

- Files over 15 MB are rejected.
- Very large images are downscaled in cached halving steps.
- Export generation can be cancelled and yields to the UI thread.
- Any heavy processing only uses the visitor's own device.

### 5. Local storage: **acceptable**

Recent files (max 5, each under 1.5 MB) are stored in `localStorage` on the user's own device, with failures ignored. This is disclosed in the Privacy Policy.

## Deployment configuration (Vercel)

- Static output, so no functions are deployed and no environment variables are needed.
- Production is served over HTTPS, with HSTS sent by the app.
- Preview deployments keep the team's default Deployment Protection.

## Recommendations (not blocking)

1. Have the Terms of Use and Privacy Policy reviewed by someone qualified before wider public launch. They are general templates and do not name a governing law or a legal entity.
2. Enable GitHub Dependabot alerts and secret scanning on the repository.
3. When moving to the library or monorepo phase, consider nonce-based CSP and Subresource Integrity.
4. Add a contact email or a GitHub Security Advisory link once the team has one.

## Update: 29 November 2026 (Google AdSense)

| Item | Result |
| --- | --- |
| Scripts | Only `pagead2.googlesyndication.com` (AdSense, publisher `ca-pub-8626316840788846`), as an `async` script in `<head>` with `crossorigin="anonymous"` |
| CSP | `script-src`, `connect-src` and `frame-src` were extended with Google ad domains only (`*.googlesyndication.com`, `*.google.com`, `*.gstatic.com`, `*.doubleclick.net`, `*.adtrafficquality.google`, `www.googletagservices.com`), and `img-src` with `https:` (ad creatives). `object-src 'none'`, `frame-ancestors 'none'`, `base-uri` and `form-action` are unchanged |
| COOP | `same-origin` → `same-origin-allow-popups`, so ad clicks can open a new tab |
| Image privacy | Unchanged. Ads run in cross-origin iframes and cannot read page memory, canvases or `blob:` URLs |
| Consent | EEA/UK/CH consent must be enabled in AdSense → Privacy & messaging (Google certified CMP). Documented in the README |
| ads.txt | `/ads.txt` is served from `public/` |
| Legal | The Privacy Policy has an Advertising section (cookies, personalisation, Google partner-sites link, opt-out links, consent). The Terms have an Advertising clause |
| Dependencies | `npm audit`: 0 vulnerabilities. No new npm packages |

## Update: 29 November 2026 (PurpleTab)

The app became PurpleTab: 12 live tools, a shared image pipeline, Theme Studio, and Vercel Web Analytics.

| Item | Result |
| --- | --- |
| Dependencies | `npm audit`: 0 vulnerabilities. New runtime packages are all MIT, ISC or Apache-2.0 (Radix UI, cva, clsx, tailwind-merge, culori, exifr, upng-js/pako, @vercel/analytics); see `THIRD_PARTY_NOTICES.md` |
| Server surface | Still none. All 23 routes are prerendered static pages; there are no API routes or server actions |
| Web Worker | Bundled same-origin chunk, allowed by the existing `worker-src 'self' blob:`. It receives only ImageBitmaps and job settings and returns Blobs |
| CSP | Unchanged. Analytics loads from `/_vercel/insights` (same origin); fonts are self-hosted via `next/font`. The browser tests check that no CSP violations or console errors occur |
| Untrusted input | Images are shown only via `<img>` with `blob:`/`data:` URLs. SVG is parsed with `DOMParser` only to read and set its size, never attached to the page. Theme Studio import uses regular expressions and `culori.parse`; nothing is evaluated |
| Metadata | Remove metadata re-encodes through canvas, which writes no EXIF/XMP/IPTC. A browser test confirms an EXIF camera field is gone from the output |
| Privacy | The Privacy Policy now covers Vercel Web Analytics (no cookies, daily-changing anonymous identifier, totals only) and Theme Studio's local storage |
| Limits | 50 files and 50 MB per file per batch, processed one file at a time to limit memory use |

## Update: 30 November 2026 (8 new tools, PWA)

| Item | Result |
| --- | --- |
| Dependencies | `npm audit`: 0 vulnerabilities. New: pdf-lib (MIT) and heic-to (LGPL-3.0, loaded as a separate file only for HEIC photos; see `THIRD_PARTY_NOTICES.md`) |
| Server surface | Still none. All pages, share images and the manifest are prerendered at build time |
| CSP | Unchanged. heic-to uses its `csp` build (no `eval`, no WebAssembly) and a `blob:` worker, already allowed by `worker-src blob:`. A browser test loads the decoder and checks there are no CSP violations |
| Service worker | Same-origin GET only; skips other origins and `/_vercel/`. Pages network-first, build files cache-first, redirected responses never cached. Served with `no-cache`. User images are never fetched, so never cached |
| Untrusted input | New tools read images only through canvas. Pixel drafts from localStorage are validated (`isValidGrid`: size and `#rrggbb` colours) before use. Hand-offs between tools stay in memory |
| Output | Blur & pixelate replaces pixels, so hidden areas can't be recovered from the saved file. Remove background, palette and PDF output contain no metadata from the source |
| Privacy | The Privacy Policy covers the pixel draft, the recently used list and the offline copy of the site's own files |
| Security review | Commit 711716d reviewed before merge (service worker, OG route, storage and hand-off data flows, HEIC decoder, downloads): no findings |

## Update: 30 November 2026 (Theme Studio kit)

| Item | Result |
| --- | --- |
| Dependencies | `npm audit`: 0 vulnerabilities. New dev-only packages: bootstrap (MIT), sass (MIT), @fontsource-variable figtree/nunito/inter (OFL). Bootstrap CSS and the three fonts are copied into `public/vendor` with their licences; nothing new is bundled into the site's JavaScript |
| CSP | Unchanged. The preview loads Bootstrap and fonts from `/vendor` (same origin), and uploaded fonts through `FontFace` from memory. Outside `@import`s in a template's CSS are removed before the preview, and the frame inherits the site's CSP, so a template can't load anything from other sites |
| Preview frame | `sandbox="allow-same-origin"` with no `allow-scripts`, `allow-forms` or navigation permissions: nothing in it can run. Template CSS goes into a `<style>` with `</style` escaped; theme CSS is set with `textContent`; the theme name is stripped of `<>&"` before it goes into the sample page |
| Untrusted input | Template CSS is read with regular expressions; values only reach the output through `parseColor` and `toPx`, or after strict checks. Imported `purpletab-theme.json` and saved themes go through `withKit`, which checks every value: colour names and hex codes, numbers (clamped), choices (allow-lists), the template path (no `..`, no leading slash; it becomes a ZIP path and a Blade `asset()` argument), font family and file names, and the template's font stack. Unit tests try a crafted file that adds an `@import` and paths with `..` |
| Generated code | Blade text outside code examples is escaped (`@` and `{{`). The `/styleguide` route only exists when APP_ENV is `local` or `dev` (`app()->environment([...])`), never in production; a Laravel test checks both. Code examples on it are shown inside `@verbatim`, so they are never run. Small inline scripts in the file, range and toast components pass element ids through Laravel's `Js::from()`, which escapes them for JavaScript inside an HTML attribute. Components use Blade's escaped output for every prop |
| Uploads | Template CSS (20 MB limit) and font files (5 MB each, by extension) are read in the browser and never sent anywhere or saved |

## Update: 30 November 2026 (Theme Studio components, phase 2)

| Item | Result |
| --- | --- |
| Table sorting | The table component only builds links (`?sort=…&direction=…`, through `fullUrlWithQuery`, escaped). The real-page example only allows known columns (`in_array`) before passing the value to `orderBy`, so a typed-in column name can't reach the query |
| Forms in menus | Dropdown items with a method other than GET and the confirm-delete button render real forms with `@csrf` (and `@method` for PUT, PATCH and DELETE). Laravel tests post to them |
| Output | Every prop is printed with Blade's escaped `{{ }}`. The only inline style is a progress bar's width, a number the component works out and clamps to 0–100 |

## Update: 1 December 2026 (Look and Motion, component library)

| Item | Result |
| --- | --- |
| Theme Studio preview | Menus, pop-ups and toasts in the preview are opened by Theme Studio's own page, which only adds and removes classes in the frame. The frame still runs no scripts |
| Component library | Static pages. The "Show in" theme comes from themes saved in this browser and goes through `withKit` (every value checked) before it becomes CSS |
| Look and Motion | New settings are allow-listed (`look`, `motion`) or booleans in `withKit`; the CSS they produce only uses theme variables and fixed values |

## Update: 12 December 2026 (media tools)

| Item | Result |
| --- | --- |
| CSP | Added `media-src 'self' blob:`, so the pages can play the visitor's own files. No other site can serve video or sound to the page |
| Permissions-Policy | Camera and microphone stay off on every page except `/screen-recorder`, which allows them and screen capture for the site itself (`self`). Ad frames on that page still can't use them. A browser test checks both headers |
| Recordings | Started only by a click, and only after the browser's own question. Every track is stopped when recording ends, is cancelled, or the visitor leaves the page. Recordings are held in memory and never sent |
| Untrusted input | Video and sound files are read by Mediabunny (JavaScript) and the browser's own codecs. Files over 2 GB are turned down. Titles and tags are never put on the page |
| Hidden data | Videos lose their tags, including the place they were filmed. A fast trim can keep a few seconds from before the start mark inside the file. The page says so next to the choice |

## Update: 17 December 2026 (citations, BibTeX & RIS, charts)

| Item | Result |
| --- | --- |
| CSP | `connect-src` gains `https://api.crossref.org` and nothing else. Only Citation generator calls it, and only when the visitor presses Look up |
| What is sent | The DOI, in the address (`/works/{doi}`, encoded). No cookies (`credentials: "omit"`), no referrer, no email or other contact details. Disclosed in the Privacy Policy |
| Untrusted input | Crossref's reply, pasted BibTeX, RIS and CSL JSON, and opened files are read as text into plain records. Every value is escaped before it goes into a reference, and charts escape column names and values before they go into the SVG. Unit tests cover both |
| Storage | The reference list and the chosen style are kept in this browser's localStorage and never sent |

## Update: 17 December 2026 (Docs builder, flowcharts, annotate screenshot)

| Item | Result |
| --- | --- |
| CSP | Unchanged. Everything runs in the page; no new outside address |
| Mermaid | Not used. Its flowchart text is read by our own small parser and drawn by our own layout. Mermaid is MIT licensed, but about 16.7 MB across many diagram packages, and it draws labels as HTML inside `foreignObject`, which would put pasted text into the page as markup. Ours escapes every label before it goes into the SVG |
| Text in documents | Kept as runs of text with bold, italic, code and link flags, never as HTML. The editor reads what is typed back into runs and drops everything else. Pasting puts in plain text only. Links are kept only for `http`, `https` and `mailto` addresses. Every download (PDF, Word, web page, Markdown) escapes the text for its own format; unit tests try `<script>` in titles, text and captions |
| Saved files | `.localtab-doc` files are ZIPs opened as untrusted: size caps before anything is unpacked (300 MB file, 20 MB document, 60 MB per picture, 600 MB in all), the document is rebuilt field by field with limits on pages, blocks and text, ids must match a short pattern, and each picture must start with real image bytes (an SVG or anything else is dropped). Opened pictures get new ids, so a file can't overwrite another document's pictures |
| Pictures | Screenshots are kept as the original PNG, JPG, WebP or GIF; HEIC and SVG are drawn to a canvas and kept as PNG. Hide paints a solid box into the picture, so what was under it is gone from the downloads. Blur is for looks and the page says so |
| Storage | Documents and pictures are kept in IndexedDB (`localtab-docs`), the last flowchart and the last open document id in localStorage. Nothing is sent. Disclosed in the Privacy Policy |


## Update: 19 December 2026 (design and text tools, AI tools page)

| Item | Result |
| --- | --- |
| CSP | Unchanged. No new outside address |
| Dependencies | New: svgo 4.1.0 and markdown-it 15.1.1 (both MIT). `npm audit` shows 3 moderate warnings, all from one package: css-what 7.0.0, used by SVGO through css-select. A selector nested very deeply can overflow the stack, and some selectors are written back wrongly. There is no fixed version that SVGO's ready-made browser file uses, so an override would not help. **Accepted**: the only input is the visitor's own file, SVGO runs in a worker that is stopped after 15 seconds, and a crash there shows as "Can't read it". Update SVGO when a fixed version is out |
| SVG files | Read as text. Pictures on the page are shown through `<img>`, where an SVG can't run scripts or load other files. The code is shown as text. Nothing from the file becomes part of the page |
| Markdown | HTML in the text is shown as text, not used (`html: false`). Links keep markdown-it's own check, which drops `javascript:` and similar addresses. Unit and browser tests try both |
| Pictures in Markdown | A picture linked by address loads from its own site, so that site sees the visit. The page's questions and the Privacy Policy say so |
| Untrusted pictures | Image compare, Color blindness check and Link preview image check the real type of each file and cap its size before drawing it |
| Storage | The Markdown text is kept in localStorage (`localtab:markdown`) until it is cleared, and never sent. Disclosed in the Privacy Policy |

## Update: 22 December 2026 (thumbnail maker, carousel maker, feed planner)

| Item | Result |
| --- | --- |
| CSP | Unchanged. No new outside address |
| Dependencies | None added. Thumbnail maker uses the AI model and runtime that Remove background already ships, loaded from LocalTab on first use |
| Untrusted pictures | Every photo has its real type checked and its size capped at 50 MB before it is drawn. Pictures are shown from copies made on a canvas, so an SVG can't run scripts or load other files |
| Text | Words are drawn on a canvas, never put in the page as markup. Captions in the calendar file are escaped for that format; a unit test covers it |
| Storage | Feed planner keeps the plan and the original photos in IndexedDB (`localtab-feed`), apart from the Docs builder. A stored plan is rebuilt field by field when it is read. Photos the plan no longer uses are dropped on the next save, and Delete this plan clears both. Nothing is sent. Disclosed in the Privacy Policy |
| File names | Photo names in the download lose characters that can't be used in a file name, and each gets a number in front |

## Update: 22 December 2026 (save a frame, video speed, logo on video, vertical video, subtitles)

| Item | Result |
| --- | --- |
| CSP | Unchanged. No new outside address |
| Dependencies | None added. The five tools use Mediabunny and the browser's own video support, like the other media tools |
| Videos | Read in pieces from the visitor's own file, up to 2 GB. The place and phone model stored in a video are left out of the new file |
| Logos | The real type of each picture is checked and its size capped at 50 MB before it is drawn on a canvas, so an SVG can't run scripts or load other files |
| Subtitle files | Capped at 5 MB and 5,000 lines, and read as text. Tags and styling are dropped. Words are drawn on a canvas or shown in text boxes, never put in the page as markup. In a VTT file `&`, `<` and `>` are escaped; a unit test covers it |
| Storage | Nothing is stored. The page warns before it closes when subtitles haven't been saved |

## Update: 22 December 2026 (remove personal details, journal figure, equation editor)

| Item | Result |
| --- | --- |
| CSP | Unchanged. No new outside address. A browser test fails if the Equation editor asks another site for anything |
| Dependencies | New: MathJax 4.1.3 (Apache-2.0) and MathLive 0.111.4 (MIT), used only by the Equation editor and served from this site. `npm audit` shows only the 3 moderate css-what warnings accepted on 19 December |
| LaTeX | Untrusted. Commands that add links, ids or styles (`html`), load extensions (`\require`) or define commands are off, so nothing typed becomes a link or loads a file. The picture is an SVG made of shapes, shown through `<img>` or as nodes MathJax made. Its text parts are text nodes |
| Spreadsheets with personal details | Read in the browser, never stored or sent. The new file is written from nothing with only the chosen sheet, so other sheets, notes, hidden columns, formulas and the author's name can't be left in it. A browser test unpacks the saved Excel file and looks for the names. Codes and secret days come from `crypto.getRandomValues`. The page says that names in comments can be missed, and doesn't promise that nobody can be found |
| Figures | The real type of each picture is checked and its size capped at 50 MB. PDFs are drawn by PDF.js, or placed whole inside the new PDF |
| Storage | Equations are kept in localStorage (`localtab:equations`) only when someone presses Keep, checked when they are read, and never sent. Disclosed in the Privacy Policy. The other two tools store nothing |

## Update: 22 December 2026 (AI tools: text from a picture, upscale image, voice cleanup)

| Item | Result |
| --- | --- |
| CSP | Unchanged. The models and the engine come from this site, in `public/ai`. The AI runs in up to three workers of this site. A browser test fails if a tool asks another site for anything |
| Dependencies | None added. onnxruntime-web 1.20.1 was already used by Remove background |
| Models | Four files, each checked by size after the download, so a wrong or cut-off file is refused. A model file holds numbers and a list of steps, and the engine runs it inside WebAssembly, without access to the page |
| Files | The real type of each picture is checked and capped at 50 MB. PDFs are drawn by PDF.js, up to 30 pages. Recordings and videos are limited by length, so they fit in memory. Text that was read is shown as a value in a text box, never as HTML |
| Privacy | Pictures, recordings and the text read from them are never stored or sent. Disclosed in the Privacy Policy |
| Accuracy | The pages say that the AI makes mistakes, list the words the reader wasn't sure about, and warn against using Upscale image for number plates and documents |
| AI tools page | Live, so it's in the sitemap, may be indexed and may show ads |

## Update: 23 December 2026 (Excel tools: combine, split, compare, clean up, PDF to Excel)

| Item | Result |
| --- | --- |
| CSP | Unchanged. No new outside address. A browser test fails if reading a scan asks another site for anything |
| Dependencies | None added. The tools use JSZip, PDF.js and the text reader that were already here |
| Excel files | Untrusted. Capped at 50 MB. Read as text with the site's own reader, never run: macros and formulas aren't executed. Everything written into a new file is escaped, and a browser test reads each part of each saved file with a strict XML reader |
| Split files | Written from nothing with only that part's rows, so other branches' figures can't be left inside. Hidden rows and columns are pointed out before saving |
| Clean up a sheet | Changes a copy of the visitor's own file. When removing rows could upset a formula, a table or a pivot table, the page says so, or doesn't remove them |
| PDFs | Capped at 50 MB and 500 pages, opened by PDF.js in its worker. Words are shown as text, never as HTML. Copied tables are escaped |
| Privacy | Files are never stored or sent, and nothing is kept after the page closes |
