# Home page

The home page is a ruled grid, in the style of shadcn.io. It shows real tools and components instead of describing them.

## Layout

- One centred column with a line on each side. Each section has a top border and small "+" marks where the lines cross.
- The headline, then the wall: four columns of small, real things. The first card is a working drop zone.
- Sections: image tools, components, Theme Builder, icons, the stack, privacy, questions and a closing call to action.
- Each section has a heading, one line with bold key words, and a grid of named cells that open the matching page.

## Where things live

| What | File |
| --- | --- |
| The page | `src/app/page.tsx` |
| Styles (all under `.hm`) | `src/components/home/home.css` |
| Wall | `Wall.tsx` |
| Cells for tools, components, stack and numbers | `Cells.tsx`, `Cell.tsx` |
| Theme Builder picture | `BuilderPanel.tsx` |
| Colour that re-themes the page | `HomeTheme.tsx`, `Swatches.tsx` |
| Icons | `IconGrid.tsx` |
| Questions | `Faq.tsx` |
| Hairline drawings | `Hairline.tsx` |
| Motion | `HomeMotion.tsx` |

The counts in the headings come from the data (the tool registry, `UI_COMPONENTS` and the icon library), so they never go out of date.

## The drop zone

The first wall card is `HomeDrop`. Drop an image, then pick a tool from the list. The files go to that tool the same way as before. The "Choose an image" buttons open the same picker.

## Colour

The five swatches set the site's primary colour for the home page only. They override `--primary` on the `.hm` wrapper, so the navbar and footer keep their own colour. In the Theme Builder picture the colour also changes by itself while the section is on screen, until you pick one.

## Motion

All of it is in `HomeMotion.tsx`, and all of it is off under reduced motion.

- Sections fade in as they scroll into view. Anything already on screen is left alone, so there is no flash.
- Hairline drawings are drawn in line by line, and again on hover.
- Numbers count up. The compress card counts down from 4.2 MB to 380 KB.
- A soft light follows the pointer on the cells.

Nothing is hidden until the script has run, so the page reads fine without it.

## Hairline drawings

The drawings are small inline SVG on a 64 by 64 grid. The line stays one pixel wide at every size. There are no image files.
