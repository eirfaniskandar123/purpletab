# Motion

Motion in LocalTab has a job: show where something came from, confirm an action, or guide the eye to what changed. It should never slow someone down or get in the way of using a tool.

## Principles

1. **Purposeful.** Animate to explain a change (a panel opening, a result arriving, a file being added), not for decoration.
2. **Quick.** Small controls react in 120–200 ms, panels in 300 ms, page and section entrances in about 460 ms. Nothing blocks input while it animates.
3. **Natural easing.** Things arriving decelerate (ease-out), things leaving accelerate (ease-in), things moving in place use ease-in-out. No linear motion except for scroll-linked reveals.
4. **Directional.** Content slides from the side you moved toward (menu switching), sheets slide in from their edge, and entrances rise slightly (14 px).
5. **Staggered, not slow.** Lists enter one item after another, 45 ms apart, capped at 12 items, so long lists never feel sluggish.
6. **Consistent.** Every animation uses the same tokens, so the whole site moves the same way.
7. **Respectful.** With the system setting "reduce motion", animations and transitions are cut to nearly 0 ms, scroll reveals are off, and smooth scrolling becomes instant. A browser test checks this.

## Tokens (`src/app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--motion-fast` | 120 ms | Press feedback, colour changes |
| `--motion-base` | 200 ms | Hover, small controls, things leaving |
| `--motion-panel` | 300 ms | Menus, sheets, panels |
| `--motion-slow` | 460 ms | Page and section entrances |
| `--motion-stagger` | 45 ms | Delay between list items |
| `--motion-ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Arriving, hover (also the Tailwind class `ease-smooth`) |
| `--motion-ease-in` | `cubic-bezier(0.55, 0, 1, 0.45)` | Leaving |
| `--motion-ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Moving or resizing in place |

## Classes

| Class | What it does | Where |
| --- | --- | --- |
| `.motion-page` | Page rises and fades in | Every page (`src/app/template.tsx` re-mounts on navigation) |
| `.motion-enter` | Rise and fade in; set `--i` with `stagger(i)` from `src/lib/motion.ts` for order | Hero, tool cards, settings, results, legal pages |
| `.motion-pop` | Scale up and fade in | Added file tiles, success icon, home drop card |
| `.reveal` | Rises in as it scrolls into view (CSS scroll-driven animation; no JavaScript) | Tool library, "Three steps", FAQ, related tools, footer |
| `.motion-lift` | Lifts 3 px with a purple glow on hover, presses down on click | Tool cards, step cards, "Continue with" |
| `.nav-viewport`, `.nav-content` | Menu drops in; height eases to the new content; content slides in the direction you moved | Tools menu |
| `.sheet-panel`, `.sheet-overlay` | Slides in from the right, backdrop fades | Phone menu |
| `.dropzone` | Icon floats up on hover or while a file is dragged over | Drop zones |

Buttons scale to 97% while pressed. Progress bars ease their width. FAQ items rotate their "+" when opened.

## Adding motion to something new

- Use a class above or the tokens. Don't invent new durations or curves.
- Animate only `transform` and `opacity` where you can; they are cheap for the browser.
- Make sure the element works and is readable with motion off.
