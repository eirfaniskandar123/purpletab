import { ICON_COMPONENT_SOURCE } from "./icon-source";
import { svg } from "./icons";
import { esc, type UiComponent, type UiExample } from "./types";

/** One button in an example, described once and written as both HTML and Blade. */
export interface Btn {
  label: string;
  variant?: "solid" | "soft" | "outline" | "ghost" | "link";
  /** A colour name or a shade, e.g. "danger" or "primary-700". */
  color?: string;
  size?: "sm" | "md" | "lg";
  /** Size from the md screen width up. */
  sizeMd?: "sm" | "md" | "lg";
  icon?: string;
  iconEnd?: boolean;
  iconOnly?: boolean;
  /** Where an icon-only button's tooltip goes when there's no room above it. */
  tip?: "bottom" | "left";
  loading?: boolean;
  disabled?: boolean;
  block?: boolean;
  href?: string;
  type?: "submit";
  /** Extra HTML attributes, e.g. data-bs-toggle="modal" (written the same in HTML and Blade). */
  attrs?: string;
}

export function btnClasses(b: Btn): string {
  const c = ["ui-btn"];
  if (b.variant && b.variant !== "solid") c.push(`ui-btn-${b.variant}`);
  if (b.color && b.color !== "primary") c.push(`ui-btn-${b.color}`);
  if (b.size && b.size !== "md") c.push(`ui-btn-${b.size}`);
  if (b.sizeMd) c.push(`md:ui-btn-${b.sizeMd}`);
  if (b.iconOnly) c.push("ui-btn-icon", "ui-tooltip");
  if (b.tip) c.push(`ui-tooltip-${b.tip}`);
  if (b.block) c.push("ui-btn-block");
  return c.join(" ");
}

export function btnHtml(b: Btn): string {
  const ic = b.loading ? '<span class="ui-spinner" aria-hidden="true"></span>' : b.icon ? svg(b.icon) : "";
  const text = esc(b.label);
  const inner = b.iconOnly ? ic : b.iconEnd ? `${text}${ic}` : `${ic}${text}`;
  const label = b.iconOnly ? ` aria-label="${esc(b.label)}" data-tooltip="${esc(b.label)}"` : "";
  const extra = b.attrs ? ` ${b.attrs}` : "";
  if (b.href) return `<a href="${b.href}" class="${btnClasses(b)}"${label}${extra}>${inner}</a>`;
  const state = `${b.loading ? ' disabled aria-busy="true"' : ""}${b.disabled ? " disabled" : ""}`;
  return `<button type="${b.type ?? "button"}" class="${btnClasses(b)}"${label}${state}${extra}>${inner}</button>`;
}

export function btnBlade(b: Btn): string {
  const at: string[] = [];
  if (b.variant && b.variant !== "solid") at.push(`variant="${b.variant}"`);
  if (b.color && b.color !== "primary") at.push(`color="${b.color}"`);
  if (b.size && b.size !== "md") at.push(`size="${b.size}"`);
  if (b.sizeMd) at.push(`size-md="${b.sizeMd}"`);
  if (b.icon) at.push(`icon="${b.icon}"`);
  if (b.iconEnd) at.push('icon-position="end"');
  if (b.href) at.push(`href="${b.href}"`);
  if (b.type) at.push(`type="${b.type}"`);
  if (b.loading) at.push("loading");
  if (b.disabled) at.push("disabled");
  if (b.block) at.push("block");
  if (b.tip) at.push(`class="ui-tooltip-${b.tip}"`);
  if (b.attrs) at.push(b.attrs);
  if (b.iconOnly) return `<x-pt.button ${[...at, `label="${b.label}"`].join(" ")} />`;
  return `<x-pt.button${at.length ? ` ${at.join(" ")}` : ""}>${b.label}</x-pt.button>`;
}

/** An example made of a row (or column) of buttons. */
export function btnExample(id: string, title: string, text: string, buttons: Btn[], opts: { column?: boolean } = {}): UiExample {
  const html = buttons.map(btnHtml);
  const example: UiExample = {
    id,
    title,
    text,
    column: opts.column,
    blade: buttons.map(btnBlade).join("\n"),
    html: opts.column
      ? `<div class="d-grid gap-2" style="max-width: 20rem">\n${html.map((h) => `  ${h}`).join("\n")}\n</div>`
      : `<div class="d-flex flex-wrap align-items-center gap-2">\n${html.map((h) => `  ${h}`).join("\n")}\n</div>`,
  };
  return buttons.some((b) => b.iconOnly) ? roomForTooltips(example) : example;
}

/** The same example with room above its preview, so a tooltip isn't cut off by the preview's edge. */
export function roomForTooltips(e: UiExample): UiExample {
  return { ...e, preview: `<div class="pt-3">${e.preview ?? e.html}</div>` };
}

export const ICON: UiComponent = {
  id: "icon",
  name: "Icon",
  group: "display",
  tag: "x-pt.icon",
  lede: "A Phosphor icon by name, in the text's colour and size.",
  examples: [
    {
      id: "basic",
      title: "Icons in text",
      text: "Icons are 1.25em, so they grow with the text, and they take the text colour. The drawings come from one file, <code>public/ui-icons.min.svg</code>. Get it from the Icons page with Export icons.",
      blade: `<p><x-pt.icon name="package" /> 3 items in this order</p>\n<p class="ui-text-success"><x-pt.icon name="check-circle" /> Paid</p>\n<p class="ui-text-danger"><x-pt.icon name="warning-circle" label="Problem" /> Payment failed</p>`,
      html: `<p>${svg("package")} 3 items in this order</p>\n<p class="ui-text-success">${svg("check-circle")} Paid</p>\n<p class="ui-text-danger"><svg class="ui-icon" viewBox="0 0 256 256" fill="currentColor" role="img" aria-label="Problem">${svg("warning-circle").replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg> Payment failed</p>`,
    },
  ],
  options: [
    ["name", "required", "The icon's name, like <code>check</code> or <code>trash</code>. For another weight, add it to the name, like <code>trash-bold</code> or <code>trash-fill</code>. The icon must be in your <code>ui-icons.min.svg</code>."],
    ["size", "1.25em", "Any number of pixels, like <code>16</code> or <code>40</code>, or a CSS size like <code>2em</code>. Without it, the icon follows the text size."],
    ["stroke", "2", "Only for icon files you saved yourself. The Icons page draws filled shapes, so pick a weight there instead."],
    ["color", "text colour", "A theme colour, like <code>primary</code> or <code>danger</code>, or your own, like <code>#6d28d9</code>."],
    ["label", "none", "What the icon means, when no text beside it says so. Without a label, screen readers skip the icon."],
  ],
  a11y: [
    "<b>Beside text.</b> The icon is decorative, so it's hidden from screen readers with <code>aria-hidden</code>.",
    '<b>On its own.</b> Give it a <code>label</code>. It then gets <code>role="img"</code> and an <code>aria-label</code>.',
  ],
  source: ICON_COMPONENT_SOURCE,
};

export const BUTTON: UiComponent = {
  id: "button",
  name: "Button",
  group: "actions",
  tag: "x-pt.button",
  lede: "Buttons, and links that look like buttons, in five styles and three sizes.",
  uses: ["icon"],
  examples: [
    btnExample("styles", "Styles", "Five styles, from loud to quiet. Use <b>solid</b> for the main action, <b>soft</b> or <b>outline</b> beside it, <b>ghost</b> in toolbars and <b>link</b> inside text.", [
      { label: "Solid" },
      { label: "Soft", variant: "soft" },
      { label: "Outline", variant: "outline" },
      { label: "Ghost", variant: "ghost" },
      { label: "Link", variant: "link" },
    ]),
    btnExample("colours", "Colours", "Any colour in your theme. Use <code>danger</code> for actions that delete.", [
      { label: "Primary" },
      { label: "Secondary", color: "secondary" },
      { label: "Success", color: "success" },
      { label: "Warning", color: "warning" },
      { label: "Danger", color: "danger" },
      { label: "Info", color: "info" },
    ]),
    btnExample("colours-styles", "Colours with other styles", "Every style works with every colour.", [
      { label: "Archive", variant: "soft", color: "secondary" },
      { label: "Approve", variant: "soft", color: "success" },
      { label: "Delete", variant: "outline", color: "danger" },
      { label: "Cancel", variant: "ghost", color: "danger" },
    ]),
    btnExample("shades", "Shades", 'Each colour has shades from 50 to 950. A darker shade makes a stronger button: <code>color="primary-700"</code>.', [
      { label: "400", color: "primary-400" },
      { label: "500", color: "primary-500" },
      { label: "600", color: "primary-600" },
      { label: "700", color: "primary-700" },
      { label: "800", color: "primary-800" },
    ]),
    btnExample("sizes", "Sizes", "Use <code>sm</code> in tables and toolbars, the normal size in forms, and <code>lg</code> for the main call to action.", [
      { label: "Small", size: "sm" },
      { label: "Normal" },
      { label: "Large", size: "lg" },
    ]),
    btnExample("responsive", "Size by screen width", 'Small on phones and large from tablets up, with <code>size="sm" size-md="lg"</code>. There\'s also <code>size-sm</code>, <code>size-lg</code> and <code>size-xl</code>.', [
      { label: "New order", size: "sm", sizeMd: "lg", icon: "plus" },
    ]),
    btnExample("icons", "With an icon", 'Give it an <code>icon</code> name. It goes before the text, or after it with <code>icon-position="end"</code>.', [
      { label: "New order", icon: "plus" },
      { label: "Send", icon: "paper-plane-tilt", variant: "soft" },
      { label: "Next step", icon: "arrow-right", iconEnd: true, variant: "outline" },
      { label: "Download", icon: "download", variant: "ghost" },
    ]),
    btnExample("icon-only", "Icon only", "For small actions in tables and toolbars. Give it a <code>label</code>: screen readers read it, and it shows as a tooltip when you point at the button or reach it with the keyboard.", [
      { label: "Edit", icon: "pencil", iconOnly: true, variant: "ghost" },
      { label: "Delete", icon: "trash", iconOnly: true, variant: "soft", color: "danger" },
      { label: "More", icon: "dots-three", iconOnly: true, variant: "outline", size: "sm" },
      { label: "Add", icon: "plus", iconOnly: true },
    ]),
    btnExample("loading", "Loading and disabled", "<code>loading</code> shows a spinner and stops double clicks while a form sends. Use <code>disabled</code> when the action isn't available yet.", [
      { label: "Saving…", loading: true },
      { label: "Paying…", loading: true, variant: "soft", color: "success" },
      { label: "Not available", disabled: true, variant: "outline" },
    ]),
    btnExample("block", "Full width", "<code>block</code> fills its box, which suits phones and narrow cards like a login form.", [
      { label: "Log in", block: true, type: "submit" },
      { label: "Create an account", block: true, variant: "ghost" },
    ], { column: true }),
    btnExample("link", "As a link", "With <code>href</code> it becomes an <code>&lt;a&gt;</code> that looks like a button. Use it when the button opens another page.", [
      { label: "View all orders", href: "/orders", icon: "arrow-right", iconEnd: true, variant: "outline" },
      { label: "Back", href: "/orders", icon: "arrow-left", variant: "ghost" },
    ]),
  ],
  options: [
    ["variant", "solid", "<code>solid</code>, <code>soft</code>, <code>outline</code>, <code>ghost</code> or <code>link</code>."],
    ["color", "primary", "Any theme colour, one of your own from Theme Builder, or a shade like <code>primary-700</code>."],
    ["size", "normal", "<code>sm</code> or <code>lg</code>."],
    ["size-sm, size-md, size-lg, size-xl", "none", 'The size from that screen width up, like <code>size-md="lg"</code>.'],
    ["icon", "none", "An icon before the text, like <code>plus</code>. Needs <code>x-pt.icon</code>, and the name must be in your <code>ui-icons.min.svg</code>."],
    ["icon-position", "start", "<code>end</code> puts the icon after the text."],
    ["label", "none", 'The name of a button with only an icon. Needed then. It shows as a tooltip above the button; add <code>class="ui-tooltip-bottom"</code>, <code>-left</code> or <code>-right</code> to move it.'],
    ["href", "none", "Makes it a link (<code>&lt;a&gt;</code>) that looks like a button."],
    ["type", "button", "<code>submit</code> for the button that sends a form."],
    ["loading", "false", "Shows a spinner, and stops the button being clicked again."],
    ["block", "false", "Makes it as wide as its box."],
  ],
  a11y: [
    "<b>Keyboard.</b> It's a real <code>&lt;button&gt;</code>, or an <code>&lt;a&gt;</code> with <code>href</code>, so Tab, Enter and Space work.",
    "<b>Focus ring.</b> It shows for keyboard users only, in your theme's ring colour.",
    '<b>Loading.</b> The button is disabled and has <code>aria-busy="true"</code>, so screen readers know something is happening.',
    "<b>Icon only.</b> The <code>label</code> becomes the button's <code>aria-label</code> and its tooltip. The tooltip shows on hover and keyboard focus.",
  ],
  source: `{{-- Button: <x-pt.button>Save</x-pt.button>. Needs ui.css; icons need x-pt.icon. Docs: /components/button --}}
@props([
    'variant' => 'solid',      // solid, soft, outline, ghost, link
    'color' => 'primary',      // a colour or a shade, e.g. danger or primary-700
    'size' => null,            // sm or lg
    'sizeSm' => null,          // the size from each screen width up
    'sizeMd' => null,
    'sizeLg' => null,
    'sizeXl' => null,
    'icon' => null,            // an icon name, e.g. plus
    'iconPosition' => 'start', // start or end
    'label' => null,           // required when there's only an icon
    'href' => null,
    'type' => 'button',
    'loading' => false,
    'block' => false,
])

@php
    $iconOnly = $icon && $slot->isEmpty();
    $classes = ['ui-btn'];
    if ($variant !== 'solid') $classes[] = 'ui-btn-' . $variant;
    if ($color !== 'primary') $classes[] = 'ui-btn-' . $color;
    if ($size && $size !== 'md') $classes[] = 'ui-btn-' . $size;
    foreach (['sm' => $sizeSm, 'md' => $sizeMd, 'lg' => $sizeLg, 'xl' => $sizeXl] as $from => $s) {
        if ($s) $classes[] = $from . ':ui-btn-' . $s;
    }
    if ($iconOnly) $classes[] = 'ui-btn-icon';
    // With only an icon, the label also shows as a tooltip.
    $tip = $iconOnly && $label;
    if ($tip) $classes[] = 'ui-tooltip';
    if ($block) $classes[] = 'ui-btn-block';
    $class = implode(' ', $classes);
@endphp

@if ($href)
<a href="{{ $href }}" @if ($label) aria-label="{{ $label }}" @if ($tip) data-tooltip="{{ $label }}" @else title="{{ $label }}" @endif @endif {{ $attributes->merge(['class' => $class]) }}>
@else
<button type="{{ $type }}" @if ($label) aria-label="{{ $label }}" @if ($tip) data-tooltip="{{ $label }}" @else title="{{ $label }}" @endif @endif @if ($loading) disabled aria-busy="true" @endif {{ $attributes->merge(['class' => $class]) }}>
@endif
    @if ($loading)
        <span class="ui-spinner" aria-hidden="true"></span>
    @elseif ($icon && $iconPosition !== 'end')
        <x-pt.icon :name="$icon" />
    @endif
    {{ $slot }}
    @if ($icon && $iconPosition === 'end' && ! $loading)
        <x-pt.icon :name="$icon" />
    @endif
@if ($href)
</a>
@else
</button>
@endif
`,
  usage: `<x-pt.button href="{{ route('orders.create') }}" icon="plus">New order</x-pt.button>

<form method="POST" action="{{ route('orders.destroy', $order) }}">
    @csrf @method('DELETE')
    <x-pt.button type="submit" variant="soft" color="danger" icon="trash" label="Delete order {{ $order->number }}" />
</form>`,
};
