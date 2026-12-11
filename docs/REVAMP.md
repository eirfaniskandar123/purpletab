# The revamp

The site is moving to a new look and to sections (Image, PDF, Bootstrap+, Design, Data, Text & code, File, Media). The designs are an early draft and will change, so keep colours in the tokens and sections in data.

## Colours

Carbon and orange, in light and dark. The tokens live in `src/app/globals.css`: `:root` is light, `.dark` is dark.

| Role | Light | Dark |
| --- | --- | --- |
| Page (`background`) | Porcelain `#f4f5f7` | Carbon `#0f1115` |
| Cards (`card`) | White `#ffffff` | Graphite `#1a1d23` |
| Lines (`border`) | Mist `#dfe3e8` | Steel `#2e333c` |
| Text (`foreground`, `primary`) | Carbon `#0f1115` | Porcelain `#f4f5f7` |
| Main button (`cta`) | `#f25a18` | `#ff6b2c` |

The rules:

- Two colours do most of the work. Orange marks the one button you want pressed on a screen.
- `primary` is the text colour, so selected things, outlines and icons stay neutral.
- Use `bg-cta text-cta-foreground` (or the default `Button`) only for the main action. Orange is never text, links, icons or badges.
- The text on an orange button is carbon in both modes. White on this orange is too faint.
- Light mode uses a slightly deeper orange, so the button still stands out on white.
- There are no glows. `--glow` is transparent.

## Light and dark

The site follows the device until someone uses the switch in the navbar, then keeps their choice in the browser (`localtab:mode`). A small script in `<head>` (`src/lib/mode.ts`) sets the `dark` class before the page paints, so it never flashes the wrong mode.

## Type

Onest for everything you read, JetBrains Mono for code and file sizes. Headings use weight 600.
