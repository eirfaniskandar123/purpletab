# Icons

`/icons` has every [Phosphor](https://phosphoricons.com) icon (MIT licence, 1,512 icons in six weights) and an icon maker. It is phase E of the redesign. It used to have Lucide too. Lucide's names are kept as older names, so pages built before Phosphor still work. An icon set of our own is a later project.

## Phosphor

- **Weights**: thin, light, regular, bold, fill and duotone, filled shapes on a 256 grid. There is no stroke, so **Weight** is the choice. The weight is remembered with the other choices (`purpletab:icons`).
- **Names** are Phosphor's own, with no prefix. Regular has no ending (`floppy-disk`) and the others end in the weight (`floppy-disk-bold`, `floppy-disk-fill`). No Phosphor name ends in a weight word, so `parsePhosphorName` (`src/lib/icons/phosphor.ts`) reads a name back into an icon and a weight without a list.
- **Older names**: `src/lib/icons/legacy-names.ts` maps the Lucide names the site used to Phosphor's (`trash-2` to `trash`, `settings` to `gear`). Search finds an icon by them in every weight. The regular weight writes them to the icon file as extra symbols, so a page that still asks for `trash-2` draws. A link such as `/icons#trash-2` opens the icon.
- **Search** reads the plain name (`floppy-disk`, not `floppy-disk-bold`), the older names, Phosphor's tags and categories (18). Everyday words have their own list (`SYNONYMS` in `src/lib/icons/library.ts`: `save` finds floppy-disk).
- **Loading**: the names load once (24 KB gzipped) and then one file per weight, only for a weight in use: the one you look at, regular (older names point at it), any weight a ticked icon is in, the icon maker's weight, and the weight in the Export dialog. Every file is cached for a year, because its name has the version.
- **The icon file**: a Phosphor symbol has its own `viewBox="0 0 256 256" fill="currentColor" stroke="none"`, so a stroke that `x-pt.icon` puts on the outer `<svg>` doesn't outline it. A file with Phosphor icons carries Phosphor's notice. A file opened from before Phosphor keeps its Lucide symbols as they were, with Lucide's notice (`public/lucide/LICENSE.txt`).
- **Data**: `scripts/gen-phosphor-library.mjs` reads the `@phosphor-icons/core` package (pinned) and writes `public/phosphor`. It refuses anything but plain `<path d opacity>` shapes.

## Library

- **Search** matches as above. Every word must match, and the best matches come first.
- **Categories** are shown as chips.
- **Size** (16, 20, 24, 32, 48), **weight** and **colour** (text, primary, success, danger, muted, or your own) change the grid and the code. Size also takes any number above 0. The choices are remembered in `localStorage` (`purpletab:icons`), with the code format.
- **Copy** one icon as:
  - **HTML**: `<svg class="ui-icon">` with a `<use>` that points into your icon file. ui.css makes icons 1.25em, so sizes other than 20px go in a `style` (a style beats the class; `width` and `height` attributes don't).
  - **Blade**: `<x-pt.icon name="…" size="…" color="…" />`. Settings left at their defaults are not written.
  - **SVG file**, with the drawing inside it, so it needs no other file.
- **In a button**: the icon in three ui.css buttons (before the text, after it, icon only with a label), previewed in the component library's current theme, with the code for Blade or HTML.
- **Download** SVG, or PNG (256px, in the chosen colour).
- **Open in Icon maker** sends the icon, in its weight, to the maker.
- `/icons#name` opens an icon (in its weight); `#maker` opens the maker; `?add=save,trash` ticks icons.
- **Phones**: details open in a sheet from the bottom. It's rendered on `body` (a portal), because the page's entrance animation leaves a transform that would pin `position: fixed` to the page instead of the screen.

## Your icon file

The page opens as a plain library. **Export icons** asks for one of two ways:

- **Download all** asks which weight, then gives one file with every icon in it (about 600 KB). The symbols have plain names (`heart`, not `heart-bold`), so the components, which ask for `heart`, draw that weight. The older names are in the file too.
- **Choose icons** shows tick boxes and three steps: pick icons, get the file, use it.

- `ui-icons.min.svg` is one SVG with a `<symbol id="ui-i-{name}">` for each icon, one per line (`src/lib/icons/sprite.ts`). A `<use>` takes its size and colour from the outer `<svg>`. The file must be on the same site as the page.
- Ticks are saved in `localStorage` (`purpletab:icon-picks`). Nothing is ticked to begin with. **Get the file** offers to add the icons the components draw.
- **Open my icon file** ticks what your file holds. Its drawings and your own symbols are written back as they were, and are never shown on the page.
- **Get the file** downloads it, or gives the lines to paste above `</svg>` in yours.
- `x-pt.icon` (`src/lib/ui-theme/components/icon-source.ts`) draws from `public/ui-icons.min.svg`. Icons saved one file each in `resources/views/icons` still work.

## Icon maker

An icon on a background shape (none, circle, rounded, squircle, square) in a solid, soft or gradient colour, with presets (App icon, Feature, Badge, Plain), icon size and weight, and colours from the default look or your ui.css (brand colour and its 800 shade; the ui.css is kept for this tab, like the component library's). It shows 16–64px on light and dark, so small sizes can be checked. Export SVG, PNG at 32–512px, or copy the SVG. **Open it in Icon Refactor** hands a 512px PNG to Icon Refactor (in memory, `setHandoff`) for favicons and app icons. Settings are remembered (`purpletab:icon-maker`).

`makerSvg` (`src/lib/icons/maker.ts`) builds one SVG; PNG is that SVG drawn on a canvas. Colours must be `#rrggbb`, so nothing else reaches the markup.

## Data

`public/phosphor` holds the names file and one file per weight (see above), made by `scripts/gen-phosphor-library.mjs` (the command is at the top of the script). To move to a new Phosphor version, install it with `npm install -D --save-exact @phosphor-icons/core@<version>` and run the script. It also writes `src/lib/icons/phosphor-meta.ts` (version, count, categories) and the page picks up the new file names.

The component library's own examples use the small `src/lib/ui-theme/icon-data.ts` (51 regular icons, made by `scripts/gen-ui-icons.mjs` from the same data), so its pages don't load the whole set.

## Tests

- `src/lib/icons/sprite.test.ts` and `picks.test.ts`: writing and reading the icon file, and ticking.
- `src/lib/icons/phosphor.test.ts`: the Phosphor data matches `phosphor-meta.ts` in every weight; only plain paths; names read back into an icon and a weight; the older names; search; the whole library as one file in any weight; the code in each format; the icon file's symbol.
- `src/lib/icons/icons.test.ts`: every icon the component library uses exists with the same drawing; the code to copy; the maker's SVG, weights, presets and colour checks.
- `e2e/icons.spec.ts`: search, copy, remembered choices, downloads (SVG, PNG), categories, weights, older names, the whole-library download in a weight, the maker's presets and weights and PNG size, the hand-over to Icon Refactor, the phone sheet, ticking, the downloaded and opened file, and that the file draws at any stroke.
