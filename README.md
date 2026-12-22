# LocalTab

**Free tools that work right here in this tab.**

LocalTab is a free library of simple tools for images, PDFs, video, sound, data and text. It also has Bootstrap+, a theme builder, components and icons for Bootstrap. Every tool runs in the browser, so files never leave the visitor's device.

| Home | Mega menu |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Mega menu](docs/screenshots/mega-menu.png) |
| **A tool** | **Theme Builder** |
| ![Compress image](docs/screenshots/tool.png) | ![Theme Builder](docs/screenshots/theme-builder.png) |
| **Components** | **Check my page** |
| ![Components](docs/screenshots/components.png) | ![Check my page in Theme Builder](docs/screenshots/theme-builder-check.png) |

## Tools

22 tools are live. The site shows only finished tools; the 5 planned ones are kept in the registry (`PLANNED_TOOLS`) and in [docs/PURPLETAB_PLAN.md](docs/PURPLETAB_PLAN.md), and appear once they are built.

| Group | Tools |
| --- | --- |
| **Make smaller** | Compress image · Resize image · Crop image |
| **Change format** | Convert to JPG · Convert to PNG · Convert to WebP · HEIC to JPG · SVG to PNG · Image to PDF |
| **Fix & edit** | Rotate & flip · Add watermark · Blur & pixelate · Remove metadata · Remove background |
| **Make graphics** | Pixel Profile Maker · Icon Refactor · Social media sizes |
| **For developers** | Theme Builder · Components · Icons · Color palette · Image to Base64 |

The navbar has a **Tools** menu (every group, five columns), direct links to **Theme Builder**, **Components** and **Icons**, and site search on **Ctrl K** (tools, components and their examples, and the icons). The home page is a ruled grid. Under the headline is a wall of real tools and components: the first card is a working drop zone (drop an image and pick a tool), and a colour card re-themes the whole page. Below it are the tools, the components, a picture of Theme Builder, the icons and the FAQ. `/tools` lists every tool with filters and a search.

Every image tool handles up to 50 files at once, shows a before/after comparison, downloads one file or a ZIP, and can pass its results straight to the next tool ("Continue with"). iPhone photos (HEIC) work in every image tool, not only HEIC to JPG.

- **Pixel Profile Maker**: a 16 × 16 or 32 × 32 pixel editor with mirror drawing, five palettes, undo, ten original starter characters and PNG export at 512 or 1024 px (square or round).
- **Excel tools** (Combine Excel files, Split a sheet, Compare two sheets, Clean up a sheet, PDF to Excel) live in `src/lib/office`. New files are written by `out.ts`. Clean up a sheet edits the visitor's own file (`rows.ts` moves formulas, merged cells and rules when rows go). `pdf-tables.ts` finds tables from drawn lines or from the gaps between words, and reads scans with the same models as Text from a picture.
- **AI tools** (Text from a picture, Upscale image, Voice cleanup and Remove background) run small models in the browser, with onnxruntime-web in workers. The models are in `public/ai` and load on first use. Remove background can also work by colour, for logos and screenshots.
- **Installable and offline**: LocalTab is a PWA. Tools you have opened keep working without a connection.
- Each tool page has how-to steps, an About section and an FAQ, plus a share image (`/og/<slug>`) for links.

The logo is a letter L with an orange tab in its corner. Motion follows a small set of rules (quick, eased, staggered, and off when the system asks for reduced motion); see [docs/MOTION.md](docs/MOTION.md). Site text follows [docs/WRITING.md](docs/WRITING.md): plain and direct, one idea per sentence.

**Components and Theme Builder**: `/components` has 63 components (charts and a data table included) and utility classes for Laravel and Bootstrap (Blade `<x-pt.*>` and plain HTML) that only use `ui-` classes from one file, `ui.css` (plus `ui.js` for select menus, colour fields, charts and the data table), so existing pages don't change. **Theme Builder** makes your own `ui.css` in six steps, and the last one can leave out the components you don't use and minify the files (`ui.min.css`, `ui.min.js`). **Icons** (`/icons`): every Phosphor icon in six weights, to download as one small file of your own (`ui-icons.min.svg`) or copy as HTML, Blade or SVG, and an icon maker for app and feature icons. See [docs/UI_CSS.md](docs/UI_CSS.md), [docs/THEME_BUILDER.md](docs/THEME_BUILDER.md) and [docs/ICONS.md](docs/ICONS.md).

## Quick start

Requirements: Node.js 22 or newer (the build uses 24, see `.node-version`).

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Writes `public/_headers` and `public/_redirects`, then builds the whole site as plain files in `out/` |
| `npm run preview` | Serves `out/` exactly as Cloudflare does, with the same headers and redirects (Wrangler, port 8787) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) against `out/`, served by Wrangler on port 3100. Run `npm run build` first. |

Browser tests download Playwright's Chromium the first time (`npx playwright install chromium`). To use the Google Chrome you already have instead, set `PW_CHANNEL=chrome`.

GitHub Actions runs lint, type check, unit tests, build and browser tests on every pull request (`.github/workflows/ci.yml`).

## Project structure

```
src/
  app/                    pages: home, /[tool] (standard image tools), icon-refactor, theme-builder,
                          image-to-base64, privacy, terms, sitemap, robots, icons
  components/
    ui/                   shadcn/ui-style components (Radix underneath)
    site/                 Navbar (Tools menu, kit links), SiteSearch (Ctrl K), mobile menu, Footer, Logo
    home/                 home page (wall, cells, motion, drop zone), tool library (/tools)
    tool/                 ToolShell (upload → settings → result), ToolPage, Dropzone, BeforeAfter, Base64Tool
    theme-builder/        Theme Builder screen
    ui-library/           component library pages, preview frames
    icon-refactor/        Icon Refactor screens
  tools/
    registry.ts           all 24 tools: name, category, icon, status, accepted files, page text, FAQ
    image-tools.tsx       settings panel + recipe for each standard image tool
  lib/
    image/                pipeline (crop, resize, rotate, encode, target size), decoding, ZIP
    workers/              image.worker.ts (batch processing off the main thread)
    store/handoff.ts      files passed between tools
    ui-theme/             ui.css generator, components (Blade + HTML), Theme Builder logic
    theme-studio/         palette, template reader, old Theme Studio themes
    icon-refactor/        Icon Refactor engine
e2e/                      Playwright tests and the screenshot script
scripts/make-icons.mjs    regenerates favicon.ico, apple-icon.png and the app icons in public/icons
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [Adding a tool](docs/ADDING_A_TOOL.md) · [Build plan](docs/PURPLETAB_PLAN.md) · [Icon Refactor docs](docs/icon-refactor/USER_GUIDE.md)

## Design

- shadcn/ui-style components and colour names, dark by default (the **Midnight** theme) with a purple glow.
- Four more presets (Royal, Violet, Lavender, Plum) are defined in `src/app/globals.css`. There is no theme switch on the site.
- Logo: a letter L with an orange tab in its corner (`src/lib/logo.ts`, `src/app/icon.svg`).

## Privacy, security and legal

- Files are processed only in the browser and are never uploaded or shared, including with advertisers.
- Third parties: **Google AdSense** (ads in labelled spots) and **Cloudflare Web Analytics** (no cookies, page counts only). Both are disclosed in the Privacy Policy (`/privacy`).
- Strict security headers in `src/lib/site-headers.mjs`, written to Cloudflare's `_headers` file at build time. `npm audit` reports 0 known vulnerabilities.
- [SECURITY.md](SECURITY.md) · [Security review](docs/SECURITY_REVIEW.md) · [LICENSE](LICENSE) (MIT) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Monetisation (Google AdSense)

Publisher ID: `ca-pub-8626316840788846`. Already in the code:

- the `<meta name="google-adsense-account">` tag and the AdSense `<script async>` snippet in `<head>` (`src/app/layout.tsx`, configured in `src/lib/ads.ts`)
- `public/ads.txt`: `google.com, pub-8626316840788846, DIRECT, f08c47fec0942fa0`
- two fixed, labelled ad spots (`src/components/AdSlot.tsx`): below the results on every tool page, and above the footer on every page. **They stay hidden until their ad unit IDs are set.**

### Steps to start earning

1. **Host the site on its domain**, `localtab.cc` (see Hosting below). AdSense doesn't accept free subdomains such as `*.workers.dev`.
2. Optionally set `NEXT_PUBLIC_CONTACT_EMAIL` (for example `hello@localtab.cc`) as a build variable to show an email address on the Contact page.
3. **Add the site in AdSense** (Sites → Add site). Verification uses the meta tag and script, which are already live.
4. **Check `https://<your-domain>/ads.txt`** shows the line above.
5. **Enable the consent message** in AdSense → Privacy & messaging → European regulations. This is required for EEA, UK and Swiss visitors.
6. **Wait for approval**, usually a few days to a few weeks.
7. After approval, **create 2 Display ad units** ("Tool results" and "Footer") and set them as **build variables** in Cloudflare (the Worker → Settings → Build → Variables and secrets). They are written into the pages when they're built, so runtime variables won't work:
   - `NEXT_PUBLIC_ADSENSE_SLOT_EXPORT` = the Tool results unit's slot number
   - `NEXT_PUBLIC_ADSENSE_SLOT_FOOTER` = the Footer unit's slot number

   Then **retry the latest build** so the pages include them.

Never click your own ads or ask others to.

## Hosting (Cloudflare)

The site is plain files, built by `npm run build` into `out/` and served by Cloudflare Workers as static assets (`wrangler.jsonc`). There is no Worker script, so requests are free on the free plan. Limits to keep in mind: 20,000 files and 25 MiB per file.

- **Headers and redirects**: `src/lib/site-headers.mjs` is the only place to change them. Cloudflare joins two values of the same header with a comma, so `Cache-Control` is only set on narrow paths, and the recorder page removes `Permissions-Policy` (`! Permissions-Policy`) before setting its own.
- **Builds**: the Worker in the dashboard must be named `localtab`, like `name` in `wrangler.jsonc`. Workers Builds runs `npm run build` on every push. `main` deploys to localtab.cc and www.localtab.cc (`routes` in `wrangler.jsonc`). Other branches get a preview link on workers.dev, sent with `X-Robots-Tag: noindex`.
- **Dashboard settings** (not in the code):
  - Web Analytics: turn on automatic setup for localtab.cc. The CSP already allows its beacon. If the beacon (`static.cloudflareinsights.com/beacon.min.js`) doesn't show up in the pages, copy the site token from the Web Analytics page into the build variable `NEXT_PUBLIC_CF_BEACON_TOKEN` and rebuild: the site then adds the script itself.
  - Rules → Templates → **Redirect from WWW to root** (301).
  - SSL/TLS → Edge Certificates → **Always Use HTTPS** on.
  - Keep **Rocket Loader** off. It rewrites scripts, which breaks the CSP and the pages.
  - Turn **Email Address Obfuscation** off (Security → Settings, or Scrape Shield). It rewrites email addresses in the HTML, which breaks the pages when they start and the code samples.
  - Optional: Email Routing for an address like hello@localtab.cc that forwards to your own inbox.
- **The old address**: `vercel.json` sends every page of purple-tab.vercel.app to the same page on localtab.cc (301), once main deploys there.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Radix UI · Canvas + Web Workers (OffscreenCanvas) · UPNG.js · culori · exifr · JSZip · lucide-react · Vitest · Playwright
