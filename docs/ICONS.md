# Icons

`/icons` has every [Lucide](https://lucide.dev) icon (ISC licence) and every [Phosphor](https://phosphoricons.com) icon (MIT licence), and an icon maker. It is phase E of the redesign.

## Lucide and Phosphor

A switch at the top of the library chooses the set. It is remembered with the other choices (`iconSet`, `weight`).

- **Lucide**: 2,124 icons, stroke on a 24 grid. **Stroke** sets the line width.
- **Phosphor**: 1,512 icons in six weights (thin, light, regular, bold, fill, duotone), filled shapes on a 256 grid. There is no stroke, so **Weight** takes its place.
- **Names**: Lucide names are as they were. A Phosphor icon is `ph-<name>` for regular and `ph-<name>-<weight>` for the rest (`ph-floppy-disk`, `ph-floppy-disk-bold`, `ph-floppy-disk-fill`). The prefix means the two sets never clash. Phosphor's `-fill` ending is kept, not renamed. `parsePhosphorName` in `src/lib/icons/phosphor.ts` reads a name back into the icon and the weight.
- **Search** reads the plain name (`floppy-disk`, not `ph-floppy-disk-bold`) and Phosphor's tags. Everyday words have their own list for Phosphor (`PHOSPHOR_SYNONYMS`: `save` → floppy-disk).
- **Loading**: Phosphor loads only when chosen, or when ticked icons or the address need it: the names once (24 KB gzipped) and then one file per weight (150 to 216 KB gzipped). Lucide visitors download none of it.
- **The icon file**: a Phosphor symbol has its own `viewBox="0 0 256 256" fill="currentColor" stroke="none"`, so the stroke that `x-pt.icon` puts on the outer `<svg>` doesn't outline it. A file with Phosphor icons also carries Phosphor's notice.
- **Not for Phosphor**: Open in Icon maker, and stroke (in Blade, HTML and the SVG file).
- **Data**: `scripts/gen-phosphor-library.mjs` reads the `@phosphor-icons/core` package (pinned) and writes `public/phosphor`. It refuses anything but plain `<path d opacity>` shapes.

## Library

- **Search** matches the name, Lucide's older names (`trash-2` finds `trash`), everyday words that aren't in Lucide's tags (`delete` → trash, `edit` → pencil, `home` → house; `SYNONYMS` in `src/lib/icons/library.ts`), Lucide's tags and its categories. Every word must match; the best match comes first.
- **Categories** are Lucide's own (45), shown as chips.
- **Size** (16, 20, 24, 32, 48), **stroke** (1, 1.5, 2, 2.5) and **colour** (text, primary, success, danger, muted, or your own) change the grid and the code. Size and stroke also take any number above 0. The choices are remembered in `localStorage` (`purpletab:icons`), with the code format.
- **Copy** one icon as:
  - **HTML**: `<svg class="ui-icon">` with a `<use>` that points into your icon file. ui.css makes icons 1.25em, so sizes other than 20px go in a `style` (a style beats the class; `width` and `height` attributes don't).
  - **Blade**: `<x-pt.icon name="…" size="…" stroke="…" color="…" />`. Settings left at their defaults are not written.
  - **SVG file**, with the drawing inside it, so it needs no other file.
- **In a button**: the icon in three ui.css buttons (before the text, after it, icon only with a label), previewed in the component library's current theme, with the code for Blade or HTML.
- **Download** SVG, or PNG (256px, in the chosen colour).
- `/icons#name` opens an icon; `#maker` opens the maker; `?add=save,trash` ticks icons.
- **Phones**: details open in a sheet from the bottom. It's rendered on `body` (a portal), because the page's entrance animation leaves a transform that would pin `position: fixed` to the page instead of the screen.

## Your icon file

The page opens as a plain library. **Export icons** asks for one of two ways:

- **Download all** gives one file with every icon, plus the older names the components use (about 500 KB).
- **Choose icons** shows tick boxes and three steps: pick icons, get the file, use it.

- `ui-icons.min.svg` is one SVG with a `<symbol id="ui-i-{name}">` for each icon, one per line (`src/lib/icons/sprite.ts`). A `<use>` takes fill, stroke, stroke width and colour from the outer `<svg>`, so every setting is free. The file must be on the same site as the page.
- Ticks are saved in `localStorage` (`purpletab:icon-picks`). Nothing is ticked to begin with. **Get the file** offers to add the icons the components draw.
- **Open my icon file** ticks what your file holds. Its drawings and your own symbols are written back as they were, and are never shown on the page.
- **Get the file** downloads it, or gives the lines to paste above `</svg>` in yours.
- `x-pt.icon` (`src/lib/ui-theme/components/icon-source.ts`) draws from `public/ui-icons.min.svg`. Icons saved one file each in `resources/views/icons` still work.

## Icon maker

An icon on a background shape (none, circle, rounded, squircle, square) in a solid, soft or gradient colour, with presets (App icon, Feature, Badge, Plain), icon size and stroke, and colours from the default look or your ui.css (brand colour and its 800 shade; the ui.css is kept for this tab, like the component library's). It shows 16–64px on light and dark, so small sizes can be checked. Export SVG, PNG at 32–512px, or copy the SVG. **Open it in Icon Refactor** hands a 512px PNG to Icon Refactor (in memory, `setHandoff`) for favicons and app icons. Settings are remembered (`purpletab:icon-maker`).

`makerSvg` (`src/lib/icons/maker.ts`) builds one SVG; PNG is that SVG drawn on a canvas. Colours must be `#rrggbb`, so nothing else reaches the markup.

## Data

`public/lucide/lucide-<version>.json` (about 155 KB gzipped, loaded only on this page, cached for a year because the name has the version) holds `[name, shapes, tags, categories, older names]` for each icon. `scripts/gen-icon-library.mjs` builds it from Lucide's source at the same version as `lucide-react`:

```sh
curl -L https://codeload.github.com/lucide-icons/lucide/tar.gz/refs/tags/1.82.0 | tar -xz
node scripts/gen-icon-library.mjs lucide-1.82.0
```

It resolves Lucide's `$extends:` categories and tags, refuses anything but plain shapes with plain attributes, copies Lucide's licence to `public/lucide/LICENSE.txt`, and writes `src/lib/icons/meta.ts` (version, count, categories).

The component library's own examples still use the small `src/lib/ui-theme/icon-data.ts` (`scripts/gen-ui-icons.mjs`), so its pages don't load the whole set.

## Tests

- `src/lib/icons/sprite.test.ts` and `picks.test.ts`: writing and reading the icon file, and ticking.
- `src/lib/icons/phosphor.test.ts`: the Phosphor data matches `phosphor-meta.ts` in every weight; only plain paths; names never clash with Lucide and read back into an icon and a weight; search; the code in each format has no stroke; the icon file's symbol.
- `src/lib/icons/icons.test.ts`: the data matches `meta.ts` and `lucide-react`'s version; every icon is only plain shapes; every icon the component library uses exists (by name or older name) with the same drawing; search; the code in each format; the maker's SVG, presets and colour checks.
- `e2e/icons.spec.ts`: search, copy, remembered choices, downloads (SVG, PNG), categories, the maker's presets and PNG size, the hand-over to Icon Refactor, the phone sheet, ticking, the downloaded and opened file, and that the file draws at any stroke.
