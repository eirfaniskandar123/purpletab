import type { ComponentGuides } from "./types";

/** The Utilities pages, by slug. */
export const UTILITIES: ComponentGuides = {
  "hover-and-focus": [
    {
      h: "When to use",
      p: ["Use these on things you build yourself, like a card that is a link or a coloured tag that opens a page. [Buttons](/components/button), menus and [linked cards](/components/card) already change on hover, so they need nothing."],
      table: {
        head: ["Class", "When it applies"],
        rows: [
          ["`hover:`", "The pointer is over the element"],
          ["`focus:`", "It was reached with Tab, or clicked into"],
        ],
      },
    },
    {
      h: "A tag that opens",
      p: ["Give the keyboard the same change as the pointer. Set the text and the background together, so the words stay readable in both states:"],
      code: {
        title: "HTML",
        code: `<a href="/products?tag=batik"
    class="ui-bg-primary-100 ui-text-primary-800 ui-rounded-lg px-3 py-1 text-decoration-none
           hover:ui-bg-primary-600 hover:ui-text-white
           focus:ui-bg-primary-600 focus:ui-text-white">Batik</a>`,
      },
    },
    {
      h: "What there isn't",
      list: [
        "**Only colours.** Backgrounds, text and borders have these versions. `hover:ui-shadow-lg` and `hover:ui-text-xl` don't exist.",
        "**No screen sizes in front.** `md:hover:ui-bg-primary-600` does nothing. Write that rule in your own CSS.",
        "**No hover on a phone.** Some phones keep the hover colour after a tap, until the next one. Never show a price or a button only on hover.",
        "**A border needs a line.** `focus:ui-border-success-500` changes the colour. Add `ui-border` if the element has no border yet.",
      ],
      after: "Nothing changes at all? The theme may leave them out. Switch hover and focus on in [Theme Builder](/theme-builder), in the Export step.",
    },
  ],
  "screen-sizes": [
    {
      h: "How to think",
      p: ["Start with the phone and write the class with nothing in front. Then add a size only where a wider screen needs something else. `ui-text-lg lg:ui-text-4xl` reads as \"large, and much larger from lg up\"."],
      table: {
        head: ["You want", "Write"],
        rows: [
          ["A bigger title on wide screens", "`ui-text-xl lg:ui-text-4xl`"],
          ["No card look on a phone", "`ui-shadow-none md:ui-shadow-lg`"],
          ["Bigger buttons on a tablet and up", "`ui-btn ui-btn-sm md:ui-btn-lg`"],
          ["To hide something on a phone", "Bootstrap's `d-none d-md-block`"],
        ],
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**Reading `md:` as \"on tablets only\".** It means from that width up, computers included. To stop it, set the next size as well.",
        "**A colour for one screen size.** Colours have no versions like `md:ui-bg-primary-100`, and neither do single corners like `md:ui-rounded-t-xl`.",
        "**Two sets of widths.** If your Bootstrap build uses its own widths, set the same ones in [Theme Builder](/theme-builder). Text and columns otherwise change at different moments.",
      ],
      after: "Test by dragging the window slowly. Trouble hides between the sizes, not at them.",
    },
  ],
  text: [
    {
      h: "Choosing sizes",
      p: ["Three or four sizes are enough for most pages. More than that, and nothing looks more important than the rest."],
      table: {
        head: ["Text", "Try"],
        rows: [
          ["Page title", "`ui-text-3xl ui-font-bold`"],
          ["Title of a card or a section", "`ui-text-lg ui-font-semibold`"],
          ["What people came to read", "`ui-text-base`"],
          ["A date, a hint, small print", "`ui-text-sm ui-text-muted`"],
          ["A tag or a chart label", "`ui-text-xs ui-font-medium`"],
        ],
      },
      after: "`ui-text-5xl` has a line height of 1, which suits a title on one line. If it wraps, `ui-text-4xl` leaves more air.",
    },
    {
      h: "Size isn't meaning",
      p: ["These classes change the look and nothing else. A big `<p>` isn't a heading to a screen reader or a search engine. Pick the heading level by its place on the page, then the size you like:"],
      code: {
        title: "HTML",
        code: `<h2 class="ui-text-lg ui-font-semibold mb-1">Delivery</h2>
<p class="ui-text-base mb-1">Your order leaves tomorrow.</p>
<p class="ui-text-sm ui-text-muted mb-0">Orders after 3 pm leave the next working day.</p>`,
      },
      after: "On a phone, keep text inside fields at 16px or more. iPhones zoom in on a field with smaller text.",
    },
  ],
};
