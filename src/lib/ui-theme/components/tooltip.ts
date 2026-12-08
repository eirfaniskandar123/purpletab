import { DARK_INK, contrast, inkOn } from "../scale";
import { colorHex, type UiSettings } from "../settings";
import { btnHtml } from "./button";
import type { UiComponent } from "./types";

export type TooltipLook = {
  placement: "top" | "right" | "bottom" | "left";
  align: "start" | "center" | "end";
  size: "sm" | "md" | "lg";
  arrow: boolean;
  transition: "slide" | "fade" | "grow" | "none";
  /** "" is the dark default. Otherwise "light", a theme colour's name, or #rrggbb. */
  background: string;
  /** "" is automatic. Otherwise "white", "dark", a theme colour's name, or #rrggbb. */
  textColor: string;
  hint: string;
};

export const TOOLTIP_LOOK: TooltipLook = { placement: "top", align: "center", size: "sm", arrow: true, transition: "slide", background: "", textColor: "", hint: "Copies the shop link" };

const WHITE = "#ffffff";
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A Blade attribute: single quotes around a value that has double quotes. */
const attr = (name: string, value: string) => (!value.includes('"') ? `${name}="${value}"` : `${name}='${value.replace(/'/g, "’")}'`);

const ownBackground = (look: TooltipLook) => look.background.startsWith("#");

/** The text colour to write in the code, or "" when ui.css picks it. Your own background has no colour of its own to pick from, so work it out. */
function textValue({ textColor, background }: TooltipLook): string {
  if (textColor === "white") return WHITE;
  if (textColor === "dark") return DARK_INK;
  if (textColor.startsWith("#")) return textColor;
  if (textColor) return `var(--ui-${textColor})`;
  return background.startsWith("#") ? inkOn(background) : "";
}

/** The tooltip as HTML and Blade, for one set of choices. The docs preview and the copied code both come from here. */
export function tooltipCode(look: TooltipLook): { html: string; blade: string } {
  const { placement, align, size, arrow, transition, background, hint } = look;
  const own = ownBackground(look);
  const text = textValue(look);
  const classes = [
    "ui-tooltip",
    placement !== "top" && `ui-tooltip-${placement}`,
    align !== "center" && `ui-tooltip-${align}`,
    size !== "sm" && `ui-tooltip-${size}`,
    background && !own && `ui-tooltip-${background}`,
    !arrow && "ui-tooltip-no-arrow",
    (transition === "fade" || transition === "grow") && `ui-tooltip-${transition}`,
    transition === "none" && "ui-tooltip-no-transition",
  ].filter(Boolean);
  const style = [own && `--ui-tooltip-bg: ${background}`, text && `--ui-tooltip-color: ${text}`].filter(Boolean).join("; ");
  const props = [
    attr("text", hint),
    placement !== "top" && `placement="${placement}"`,
    align !== "center" && `align="${align}"`,
    size !== "sm" && `size="${size}"`,
    background && !own && `color="${background}"`,
    own && `bg="${background}"`,
    text && `text-color="${text}"`,
    !arrow && `:arrow="false"`,
    transition !== "slide" && `transition="${transition}"`,
  ].filter(Boolean);
  return {
    html: `<span class="${classes.join(" ")}" data-tooltip="${escape(hint)}"${style ? ` style="${style}"` : ""}>${btnHtml({ label: "Copy link", variant: "outline", icon: "copy" })}<span class="visually-hidden">(${escape(hint)})</span></span>`,
    blade: `<x-pt.tooltip ${props.join(" ")}>\n    <x-pt.button variant="outline" icon="copy">Copy link</x-pt.button>\n</x-pt.tooltip>`,
  };
}

/** The preview: room around the button for the hint, which can stay open while you choose. */
export function tooltipPreview(look: TooltipLook, open: boolean): string {
  const { html } = tooltipCode(look);
  return `<div class="d-flex justify-content-center" style="padding: 5rem 1rem">${open ? html.replace('class="ui-tooltip', 'class="ui-tooltip ui-tooltip-open') : html}</div>`;
}

/** The two colours on screen, to measure how easy the hint is to read. */
export function tooltipColors(look: TooltipLook, s: UiSettings, mode: "light" | "dark"): { bg: string; text: string; ratio: number } {
  const dark = mode === "dark";
  const { background, textColor } = look;
  const bg = !background ? (dark ? "#f3f4f6" : DARK_INK) : background === "light" ? WHITE : background.startsWith("#") ? background : colorHex(s, background);
  const automatic = !background ? (dark ? DARK_INK : WHITE) : background === "light" ? DARK_INK : inkOn(bg);
  const text = !textColor ? automatic : textColor === "white" ? WHITE : textColor === "dark" ? DARK_INK : textColor.startsWith("#") ? textColor : colorHex(s, textColor);
  return { bg, text, ratio: contrast(bg, text) };
}

/** One hint, held open in the preview. The copied code opens on hover and focus. */
const shown = (classes: string, hint: string, label: string) =>
  `<span class="ui-tooltip${classes}" data-tooltip="${hint}">${btnHtml({ label, variant: "outline" })}<span class="visually-hidden">(${hint})</span></span>`;
const row = (items: string[], open: boolean, layout = "flex-wrap justify-content-center align-items-center column-gap-5 row-gap-5") =>
  `<div class="d-flex ${layout} py-5">\n  ${items.join("\n  ")}\n</div>`.replace(/class="ui-tooltip(?=[ "])/g, open ? 'class="ui-tooltip ui-tooltip-open' : "$&");
const bladeRow = (items: [string, string][]) => items.map(([props, label]) => `<x-pt.tooltip ${props}>\n    <x-pt.button variant="outline">${label}</x-pt.button>\n</x-pt.tooltip>`).join("\n");

// A cross, so that every hint has room to stay open: the two sideways ones point away from each other.
const SIDES = [
  shown("", "Above, the default", "Top"),
  `<div class="d-flex gap-4">\n    ${shown(" ui-tooltip-left", "On the left", "Left")}\n    ${shown(" ui-tooltip-right", "On the right", "Right")}\n  </div>`,
  shown(" ui-tooltip-bottom", "Underneath", "Bottom"),
];
const COLOURS = [
  shown("", "The default", "Dark"),
  shown(" ui-tooltip-light", "On white", "Light"),
  shown(" ui-tooltip-primary", "Your main colour", "Primary"),
  shown(" ui-tooltip-success", "Saved", "Success"),
  shown(" ui-tooltip-danger", "This can't be undone", "Danger"),
];

export const TOOLTIP: UiComponent = {
  id: "tooltip",
  name: "Tooltip",
  group: "feedback",
  tag: "x-pt.tooltip",
  lede: "A short hint with an arrow, on hover or keyboard focus. No JavaScript.",
  uses: ["button"],
  examples: [
    {
      id: "basic",
      title: "Try it",
      text: "Choose how it looks, then copy the code. It doesn't move by itself near the edge of the screen, so pick the side that has room.",
      ...tooltipCode(TOOLTIP_LOOK),
      preview: tooltipPreview(TOOLTIP_LOOK, true),
      demo: "tooltip",
      since: 8,
      minHeight: 190,
    },
    {
      id: "sides",
      since: 8,
      title: "All four sides",
      text: "The arrow points back at what the hint is about. They're held open here.",
      blade: bladeRow([
        ['text="Above, the default"', "Top"],
        ['text="On the left" placement="left"', "Left"],
        ['text="On the right" placement="right"', "Right"],
        ['text="Underneath" placement="bottom"', "Bottom"],
      ]),
      html: row(SIDES, false, "flex-column align-items-center gap-4"),
      preview: row(SIDES, true, "flex-column align-items-center gap-4"),
      minHeight: 260,
    },
    {
      id: "colours",
      since: 8,
      title: "Colours",
      text: "Any colour in your theme, or <code>light</code>. The text colour follows, so it stays readable.",
      blade: bladeRow([
        ['text="The default"', "Dark"],
        ['text="On white" color="light"', "Light"],
        ['text="Your main colour" color="primary"', "Primary"],
        ['text="Saved" color="success"', "Success"],
        ['text="This can\'t be undone" color="danger"', "Danger"],
      ]),
      html: row(COLOURS, false),
      preview: row(COLOURS, true),
    },
    {
      id: "word",
      title: "On a word",
      text: "Give the word <code>tabindex=\"0\"</code> so the keyboard can reach it too.",
      blade: `<x-pt.tooltip text="Sales and Service Tax, 8%" placement="bottom">\n    <span class="text-decoration-underline" tabindex="0">SST</span>\n</x-pt.tooltip>`,
      html: `<div class="py-4">\n  <span class="ui-tooltip ui-tooltip-bottom" data-tooltip="Sales and Service Tax, 8%"><span class="text-decoration-underline" tabindex="0">SST</span><span class="visually-hidden">(Sales and Service Tax, 8%)</span></span>\n</div>`,
    },
  ],
  options: [
    ["text", "required", "The hint."],
    ["placement", "top", "<code>top</code>, <code>right</code>, <code>bottom</code> or <code>left</code>."],
    ["align", "center", "<code>start</code> or <code>end</code> slides the hint along that side."],
    ["size", "sm", "Text size: <code>sm</code> (12px), <code>md</code> (14px) or <code>lg</code> (16px)."],
    ["color", "dark", "A theme colour such as <code>primary</code>, or <code>light</code>."],
    ["bg", "none", "Your own background, such as <code>#6d28d9</code>."],
    ["text-color", "automatic", "Your own text colour. Give one with <code>bg</code>."],
    ["arrow", "true", "<code>:arrow=\"false\"</code> takes the arrow away."],
    ["transition", "slide", "<code>slide</code>, <code>fade</code>, <code>grow</code> or <code>none</code>."],
  ],
  a11y: [
    "<b>Keyboard.</b> It shows on focus as well as on hover.",
    "<b>Screen readers.</b> The hint is also in hidden text, so it's read out.",
    "<b>Colours.</b> With your own colours, keep a contrast of 4.5:1 or more.",
    "<b>Motion.</b> It doesn't move for people who ask for less motion.",
    "<b>Phones.</b> They have no hover, so don't put anything important only in a tooltip.",
  ],
  source: `{{-- Tooltip without JavaScript: <x-pt.tooltip text="…">…</x-pt.tooltip>. Docs: /components/tooltip --}}
@props([
    'text',
    'placement' => 'top',    // top, right, bottom, left
    'align' => 'center',     // start, center, end
    'size' => 'sm',          // sm, md, lg
    'color' => null,         // a theme colour (primary, success …) or light
    'bg' => null,            // your own background, such as #6d28d9
    'textColor' => null,     // your own text colour
    'arrow' => true,
    'transition' => 'slide', // slide, fade, grow, none
])

@php
    $style = implode('; ', array_filter([
        $bg ? "--ui-tooltip-bg: {$bg}" : null,
        $textColor ? "--ui-tooltip-color: {$textColor}" : null,
    ]));
@endphp

<span data-tooltip="{{ $text }}" {{ $attributes->class([
    'ui-tooltip',
    "ui-tooltip-{$placement}" => $placement !== 'top',
    "ui-tooltip-{$align}" => $align !== 'center',
    "ui-tooltip-{$size}" => $size !== 'sm',
    "ui-tooltip-{$color}" => $color,
    'ui-tooltip-no-arrow' => ! $arrow,
    'ui-tooltip-fade' => $transition === 'fade',
    'ui-tooltip-grow' => $transition === 'grow',
    'ui-tooltip-no-transition' => $transition === 'none',
])->merge($style ? ['style' => $style] : []) }}>
    {{ $slot }}
    <span class="ui-sr-only">({{ $text }})</span>
</span>
`,
};
