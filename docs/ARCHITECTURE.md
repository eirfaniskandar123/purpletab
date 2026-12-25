# LocalTab architecture

LocalTab is a statically built Next.js app. There is no server code: every tool runs in the visitor's browser. Icon Refactor has its own engine, described in [icon-refactor/ARCHITECTURE.md](icon-refactor/ARCHITECTURE.md).

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: a ruled grid with a wall of real tools and components (the first card is a working drop zone), cells for the tools, components, icons and kit, a Theme Builder picture and a FAQ. See [HOME_PAGE.md](HOME_PAGE.md) |
| `/tools` | Every tool, grouped, with category tabs and a search. `/tools#convert` opens one group |
| `/[tool]` | Every standard image tool, generated from the registry at build time (`generateStaticParams`, `dynamicParams = false`) |
| `/icon-refactor`, `/theme-builder`, `/image-to-base64`, `/pixel-profile-maker`, `/image-to-pdf`, `/blur-image`, `/remove-background`, `/color-palette`, `/social-media-sizes` | Tools with their own screens (`kind: "custom"` in the registry) |
| `/components`, `/components/[id]` | Component library: 63 components, charts and the data table with its parts included (Blade `<x-pt.*>` and HTML), plus `/components/utilities` (an overview, then one page per group at `/components/utilities/[slug]`, listed in `src/lib/ui-theme/utility-pages.ts`; old `#section` links forward there), `/components/datatables` (DataTables in the theme) and `/components/whats-new`, on the `ui-` layer, with live previews, code and options (static pages). `/ui.css` is the default theme file and `/ui.js` its script. See [UI_CSS.md](UI_CSS.md) |
| `/about`, `/contact`, `/privacy`, `/terms` | About, contact and legal pages |
| `/sitemap.xml`, `/robots.txt`, `/og/[slug]` | Search, and 1200 × 630 share images (one per tool, built at deploy time with `next/og`) |
| `/offline` | Shown by the service worker when a page that was never opened can't load offline |

`src/app/layout.tsx` adds the navbar, footer, Onest and JetBrains Mono fonts (self-hosted via `next/font`) and the AdSense tag. It sets light or dark mode before the page paints. Cloudflare adds its Web Analytics beacon itself.

## The tool registry

`src/tools/registry.ts` lists all 27 tools and pages (22 live, 5 planned) with their slug, name, category, icon, status (`live` or `soon`), badge, accepted file types, page title and description, how-to steps, an About text (`details`), FAQ and "Continue with" suggestions. `ToolInfo` in `src/components/tool/ToolPage.tsx` renders the how-to, About and FAQ plus HowTo/FAQ structured data. The tools page, the home page cells, the Tools menu, mobile menu, footer, site search, sitemap and tool pages are all built from `TOOLS`, which holds only live tools, so a new tool shows up everywhere at once. Planned tools stay in `PLANNED_TOOLS` and are not shown or routed until their status becomes `live`. Motion rules and classes are described in [MOTION.md](MOTION.md).

## Standard image tools

```
ToolShell (client)
  ├─ Dropzone: drag and drop, browse, paste; checks type, 50 files, 50 MB each
  ├─ Settings: the tool's Options component (src/tools/image-tools.tsx)
  ├─ processFile() for each file, one at a time, with a progress bar
  └─ Result: summary, warnings, before/after, file list, ZIP, "Continue with", ad spot
ToolPage (server): breadcrumb, heading, how-to, FAQ, related tools, JSON-LD for search
```

Each tool turns its settings into one `ImageJob` (`src/lib/image/types.ts`):

| Step | Fields | Used by |
| --- | --- | --- |
| Crop | `crop: { ratio, anchorX, anchorY }` | Crop |
| Resize | `resize: { width, height, percent, keepRatio, allowUpscale }` | Resize, SVG to PNG |
| Rotate / flip | `rotate`, `flipH`, `flipV` | Rotate & flip |
| Encode | `format`, `quality`, `targetKB`, `background`, `pngColors` | all |

### Pipeline (`src/lib/image/pipeline.ts`)

1. `planGeometry` works out the crop rectangle and output size (resize applies after rotation). It is pure maths and unit tested.
2. `scaleRegion` draws the crop at the output size, halving step by step for big reductions so small outputs stay sharp. SVGs are drawn directly at the final size.
3. `orient` rotates, flips and fills the background (JPG always gets one).
4. `encode`:
   - **JPG/WebP:** `toBlob`/`convertToBlob` at the chosen quality. With a target size, a 7-step binary search finds the highest quality that fits.
   - **PNG:** lossless canvas PNG, or UPNG.js palette quantisation (`pngColors`) for compression. Over the target, it steps down 256 → 16 colours.
   - If the browser returns a different type (Safari can't make WebP), the result is marked `fellBack` and the UI says so.

### Where it runs (`src/lib/image/process.ts`)

- Raster files are decoded with `createImageBitmap(file, { imageOrientation: "from-image" })`, which applies phone rotation, and the bitmap is transferred to **`image.worker.ts`**, which runs the same pipeline on `OffscreenCanvas`.
- SVGs, and browsers without `OffscreenCanvas`, use the main thread with a normal canvas. If the worker fails, the file is decoded again and finished on the main thread.
- Compress keeps the original when re-encoding didn't make a same-format file smaller (`keepIfLarger`).

### Handoff (`src/lib/store/handoff.ts`)

"Continue with" and files dropped on the homepage or a section page store `File` objects in memory and navigate client-side. The next tool reads them on mount with `useHandoff`. Nothing is persisted.

The section pages and the AI tools page (`src/components/folder`) show the names of the tools beside one picture in a folder. Bootstrap+ has its own page. They have the homepage's bar and footer, listed in `NotHome.tsx`. Pointing at a name shows what that tool does. On phones the picture stays at the top, and scrolling picks the name. `folders.tsx` puts each page together on the server and says which groups go in which column. The pictures are drawn in `art/`, one for each tool, and a unit test fails if one is missing.

`src/tools/open-with.ts` decides which tools can open the dropped files, and `FileDialog` in `FileStart.tsx` shows them. A new tool that takes files needs `accept` in the registry or a line in `OPENS`, and must call `useHandoff`.

### Remove metadata

Before processing, `exifr` reads only privacy-relevant blocks (EXIF, GPS, XMP, IPTC; not PNG/JPEG headers or colour profiles) to show what each photo contains. Re-encoding through canvas writes no metadata, and the EXIF rotation is applied to the pixels first. The browser test checks a JPEG with an EXIF camera make comes out without it.

## Tools with their own screens

| Tool | Component | Logic (unit-tested) |
| --- | --- | --- |
| Pixel Profile Maker | `PixelMaker.tsx` | `src/lib/pixel/editor.ts` (paint, mirror, fill, line, resample), `templates.ts` (10 characters, palettes). Draft in localStorage |
| Image to PDF | `ImageToPdf.tsx` | `src/lib/pdf/layout.ts` (page size, orientation, margins); PDFs are written with pdf-lib, loaded on demand |
| Blur & pixelate | `BlurTool.tsx` | `src/lib/image/obscure.ts` (scale down and up, no canvas `filter`, so it works in every browser) |
| Remove background | `RemoveBgTool.tsx` | `src/lib/image/background.ts` (border colour detection, flood fill with tolerance, soft edges, de-tinting) |
| Color palette | `PaletteTool.tsx` | `src/lib/image/palette.ts` (k-means in OKLab, CSS/SCSS/JSON export). "Open all in Theme Builder" passes every colour with `setThemeSeed` (see THEME_BUILDER.md, From Color palette) |
| Social media sizes | `SocialSizesTool.tsx` | `src/lib/image/social.ts` (presets, cover and contain maths) |

One-image tools share `useSingleImage`, `ImageIntake`, `FileBar` and `ContinueWith` from `SingleImage.tsx`. Add watermark and HEIC to JPG use the standard shell; the watermark is a pipeline step (`drawWatermark`) that also draws the live preview.

## iPhone photos (HEIC)

`decode()` in `src/lib/image/decode.ts` tries the browser first (Safari opens HEIC natively), then loads `heic-to/csp` on demand. That build needs no `eval` or WebAssembly, so the CSP did not need loosening. `fileType()` recognises HEIC by extension too, because Windows and Android often report an empty type. `inspect()` makes a small JPG preview for thumbnails.

## Video and audio (the media tools)

The screens are in `src/components/tool/media/`. The work is done by `src/lib/media/engine.ts` on top of Mediabunny, which uses the browser's own video and audio codecs (WebCodecs). It is a large import, so screens load it with `import()` when a file is opened.

- `plan.ts` holds the sums (target sizes, time ranges, GIF frames) and is unit tested without a browser.
- Browsers can't make MP3s, and Firefox can't make AAC. `ensureAudioEncoder` then loads LAME or FFmpeg's AAC encoder. Both are separate files, loaded only when needed.
- Every failure becomes a `MediaError`, whose message is ready to show.
- `record.ts` records WebM where it can, even though Chrome also offers MP4. Chrome's MP4 recordings break when a recorded window changes size. `recordingToMp4` makes the MP4 afterwards.
- Only `/screen-recorder` may ask for the camera, microphone and screen. Links on the site keep the old page's rules in force, so the recorder loads itself once more when they still block it.

Test files are in `e2e/fixtures`. The browser tests read the results back with Mediabunny to check their length, size and codecs.

## Offline

`public/sw.js` (registered by `OfflineSupport` in the layout, production only) caches LocalTab's own pages network-first and `/_next/static` files cache-first. It ignores other origins (ads, analytics) and never sees user images, which are never fetched. `/sw.js` is served with `no-cache` (see `src/lib/site-headers.mjs`) so updates arrive straight away. Recently used tools are kept in localStorage (`src/lib/store/recent.ts`).

## Theme Builder

See [THEME_BUILDER.md](THEME_BUILDER.md) and [UI_CSS.md](UI_CSS.md). The `ui.css` generator, colour scales, components and builder logic (`src/lib/ui-theme/`) are plain TypeScript with no React, unit tested in Node. `src/lib/theme-studio/` keeps the older palette and the 12 exporters (Other frameworks) and the Bootstrap template reader. Previews are script-free sandboxed iframes (`src/components/ui-library/BootstrapFrame.tsx`) that load Bootstrap and fonts from `public/vendor`.

## Styling

`src/app/globals.css` defines shadcn/ui colour variables for five presets (Midnight is used) and maps them to Tailwind with `@theme inline`, so classes like `bg-card`, `text-muted-foreground` and `bg-primary` work. `--glow` drives the purple glow (`.glow-top`, `.glow-ring`, button and card shadows). Components in `src/components/ui` follow shadcn/ui conventions (`cn()`, `cva`, Radix primitives). The Tools menu uses Radix NavigationMenu with its viewport positioned against the header, so the panel spans the full width with one column per group; it opens on hover, focus or click. Theme Builder, Components and Icons are plain links next to it. `SiteSearch` (Ctrl K, also opened by the component library's search button) searches tools, components and their examples (loaded the first time it opens) and hands icon searches to `/icons#search=…`. Dialogs and sheets that must cover the screen render on `body` through a portal, because the header's backdrop blur and the page entrance animation would otherwise pin `position: fixed` to them.

## Tests

- **Vitest** (`src/**/*.test.ts`): geometry, palette and contrast, theme import, the template reader, ui.css (scoped selectors, valid CSS, settings round trip, readable shades), the components (every class exists, every tag and icon exists), Theme Builder's file reading, registry rules.
- **Playwright** (`e2e/`): home (the wall and its links, picking a colour, copying an icon, the FAQ, the headline file picker), the tools page (groups, filters, search), the Tools menu (hover and keyboard), site search, phone menu, no source-code links, headers and AdSense tags, legal pages, every live tool's main flow including ZIP downloads, "Continue with", metadata removal, ui.css on a real Bootstrap page (nothing Bootstrap styles changes), the component library (search, code, themes, Open my ui.css, playground), Theme Builder (preview, md: sizes, states, download, imports, library link, phone), Icon Refactor end to end. No console or CSP errors are allowed.
