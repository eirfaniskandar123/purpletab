import { btnHtml } from "./button";
import { svg } from "./icons";
import type { UiComponent } from "./types";

export const CARD: UiComponent = {
  id: "card",
  name: "Card",
  group: "display",
  tag: "x-pt.card",
  lede: "A box that groups related things, like an order or a setting.",
  examples: [
    {
      id: "basic",
      title: "Title, text and actions",
      text: "Give it a <code>title</code> and a <code>description</code>. Anything in the <code>footer</code> slot sits in a row at the bottom.",
      blade: `<x-pt.card title="Order #1042" description="3 items · Aisyah Rahman · RM 248.00" style="max-width: 24rem">\n    <x-slot:footer>\n        <x-pt.button size="sm">View order</x-pt.button>\n        <x-pt.button size="sm" variant="ghost">Print</x-pt.button>\n    </x-slot:footer>\n</x-pt.card>`,
      html: `<div class="ui-card" style="max-width: 24rem">\n  <h3 class="ui-card-title">Order #1042</h3>\n  <p class="ui-card-text">3 items · Aisyah Rahman · RM 248.00</p>\n  <div class="ui-card-footer">\n    ${btnHtml({ label: "View order", size: "sm" })}\n    ${btnHtml({ label: "Print", size: "sm", variant: "ghost" })}\n  </div>\n</div>`,
    },
    {
      id: "header",
      title: "With something next to the title",
      text: "The <code>aside</code> slot sits to the right of the title, for a badge or a small button.",
      blade: `<x-pt.card title="Order #1042" style="max-width: 24rem">\n    <x-slot:aside><x-pt.badge color="success" dot>Paid</x-pt.badge></x-slot:aside>\n    <p class="ui-card-text">Ships tomorrow with Pos Laju.</p>\n</x-pt.card>`,
      html: `<div class="ui-card" style="max-width: 24rem">\n  <div class="ui-card-header">\n    <h3 class="ui-card-title">Order #1042</h3>\n    <span class="ui-badge ui-badge-success ui-badge-dot">Paid</span>\n  </div>\n  <p class="ui-card-text">Ships tomorrow with Pos Laju.</p>\n</div>`,
    },
    {
      id: "link",
      title: "The whole card as a link",
      text: "With <code>href</code>, the whole card is one link. It rises a little on hover, if your theme has motion.",
      blade: `<x-pt.card href="/orders/1042" title="Order #1042" description="Open the order to change the address." style="max-width: 24rem" />`,
      html: `<a href="/orders/1042" class="ui-card ui-card-link" style="max-width: 24rem">\n  <h3 class="ui-card-title">Order #1042</h3>\n  <p class="ui-card-text">Open the order to change the address.</p>\n</a>`,
    },
    {
      id: "grid",
      title: "Cards in a grid",
      text: "Use Bootstrap's grid around cards. <code>h-100</code> makes cards in a row the same height.",
      blade: `<div class="row g-3">\n    @foreach ($plans as $plan)\n        <div class="col-md-4">\n            <x-pt.card class="h-100" :title="$plan->name" :description="$plan->summary" />\n        </div>\n    @endforeach\n</div>`,
      html: `<div class="row g-3">\n${[
        ["Starter", "For a new shop. Up to 50 orders a month."],
        ["Growing", "Up to 500 orders, with reports."],
        ["Busy", "No limits, and a person to call."],
      ]
        .map(([t, d]) => `  <div class="col-md-4">\n    <div class="ui-card h-100">\n      <h3 class="ui-card-title">${t}</h3>\n      <p class="ui-card-text">${d}</p>\n    </div>\n  </div>`)
        .join("\n")}\n</div>`,
    },
  ],
  options: [
    ["title", "none", "The heading at the top."],
    ["description", "none", "Grey text under the title."],
    ["href", "none", "Makes the whole card a link."],
    ["aside (slot)", "none", "Something to the right of the title, like a badge."],
    ["footer (slot)", "none", "Buttons or links at the bottom, in a row."],
  ],
  a11y: [
    "<b>Heading.</b> The title is an <code>&lt;h3&gt;</code>. Change it with <code>heading=\"h2\"</code> so the page's headings stay in order.",
    "<b>Card links.</b> A linked card is one link, so keep buttons out of it.",
  ],
  source: `{{-- Card: <x-pt.card title="…" description="…">…</x-pt.card>. Docs: /components/card --}}
@props(['title' => null, 'description' => null, 'href' => null, 'heading' => 'h3', 'aside' => null, 'footer' => null])

@php $tag = $href ? 'a' : 'div'; @endphp

<{{ $tag }} @if ($href) href="{{ $href }}" @endif {{ $attributes->class(['ui-card', 'ui-card-link' => $href]) }}>
    @if ($title && $aside)
        <div class="ui-card-header">
            <{{ $heading }} class="ui-card-title">{{ $title }}</{{ $heading }}>
            {{ $aside }}
        </div>
    @elseif ($title)
        <{{ $heading }} class="ui-card-title">{{ $title }}</{{ $heading }}>
    @endif
    @if ($description)
        <p class="ui-card-text">{{ $description }}</p>
    @endif
    {{ $slot }}
    @if ($footer)
        <div class="ui-card-footer">{{ $footer }}</div>
    @endif
</{{ $tag }}>
`,
};

export const BADGE: UiComponent = {
  id: "badge",
  name: "Badge",
  group: "display",
  tag: "x-pt.badge",
  lede: "A small label for a status or a count, like Paid or 3 new.",
  examples: [
    {
      id: "colours",
      title: "Colours",
      text: "Badges are soft by default, so a row full of them stays calm.",
      blade: ["Pending:secondary", "Paid:success", "Late:warning", "Failed:danger", "New:info", "Featured:primary"]
        .map((p) => p.split(":"))
        .map(([t, c]) => `<x-pt.badge${c === "primary" ? "" : ` color="${c}"`}>${t}</x-pt.badge>`)
        .join("\n"),
      html: `<div class="d-flex flex-wrap gap-2">\n${["Pending:secondary", "Paid:success", "Late:warning", "Failed:danger", "New:info", "Featured:primary"]
        .map((p) => p.split(":"))
        .map(([t, c]) => `  <span class="ui-badge${c === "primary" ? "" : ` ui-badge-${c}`}">${t}</span>`)
        .join("\n")}\n</div>`,
    },
    {
      id: "styles",
      title: "Solid, outline and dot",
      text: "Use <code>solid</code> for counts that need attention, <code>outline</code> for quiet tags and <code>dot</code> for a status.",
      blade: `<x-pt.badge variant="solid" color="danger">3</x-pt.badge>\n<x-pt.badge variant="outline">Draft</x-pt.badge>\n<x-pt.badge color="success" dot>Online</x-pt.badge>`,
      html: `<div class="d-flex flex-wrap align-items-center gap-2">\n  <span class="ui-badge ui-badge-solid ui-badge-danger">3</span>\n  <span class="ui-badge ui-badge-outline">Draft</span>\n  <span class="ui-badge ui-badge-success ui-badge-dot">Online</span>\n</div>`,
    },
    {
      id: "in-text",
      title: "Next to text",
      text: "Badges take their size from the text around them.",
      blade: `<h3>Inbox <x-pt.badge variant="solid" color="danger">12</x-pt.badge></h3>`,
      html: `<h3>Inbox <span class="ui-badge ui-badge-solid ui-badge-danger">12</span></h3>`,
    },
  ],
  options: [
    ["color", "primary", "Any colour or shade."],
    ["variant", "soft", "<code>soft</code>, <code>solid</code> or <code>outline</code>."],
    ["dot", "false", "Adds a small dot before the text."],
  ],
  a11y: ["<b>Numbers.</b> A number on its own isn't clear to screen readers. Add hidden text: <code>12 &lt;span class=\"visually-hidden\"&gt;unread&lt;/span&gt;</code>."],
  source: `{{-- Badge: <x-pt.badge color="success">Paid</x-pt.badge>. Docs: /components/badge --}}
@props(['color' => 'primary', 'variant' => 'soft', 'dot' => false])

<span {{ $attributes->class([
    'ui-badge',
    'ui-badge-' . $variant => $variant !== 'soft',
    'ui-badge-' . $color => $color !== 'primary',
    'ui-badge-dot' => $dot,
]) }}>{{ $slot }}</span>
`,
};

export const PROGRESS: UiComponent = {
  id: "progress",
  name: "Progress bar",
  group: "display",
  tag: "x-pt.progress",
  lede: "How far along something is, like an upload or a sales target.",
  examples: [
    {
      id: "basic",
      title: "With a label",
      text: "The <code>label</code> shows above the bar with the percentage, and names it for screen readers.",
      column: true,
      blade: `<x-pt.progress label="Daily target" :value="80" />`,
      html: `<div class="d-grid gap-1" style="max-width: 26rem">\n  <div class="d-flex justify-content-between ui-help"><span>Daily target</span><span>80%</span></div>\n  <div class="ui-progress" role="progressbar" aria-label="Daily target" aria-valuenow="80" aria-valuemin="0" aria-valuemax="100">\n    <div class="ui-progress-bar" style="width: 80%"></div>\n  </div>\n</div>`,
    },
    {
      id: "colours",
      title: "Colours",
      text: "Any colour, like green when a goal is reached.",
      column: true,
      blade: `<x-pt.progress label="Stock" :value="35" color="warning" />\n<x-pt.progress label="Paid" :value="100" color="success" />`,
      html: `<div class="d-grid gap-3" style="max-width: 26rem">\n${[
        ["Stock", 35, "warning"],
        ["Paid", 100, "success"],
      ]
        .map(([l, v, c]) => `  <div class="d-grid gap-1">\n    <div class="d-flex justify-content-between ui-help"><span>${l}</span><span>${v}%</span></div>\n    <div class="ui-progress ui-progress-${c}" role="progressbar" aria-label="${l}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100">\n      <div class="ui-progress-bar" style="width: ${v}%"></div>\n    </div>\n  </div>`)
        .join("\n")}\n</div>`,
    },
  ],
  options: [
    ["value", "0", "How far along, from 0 to <code>max</code>."],
    ["max", "100", "The value that means done."],
    ["label", "none", "What it measures. It shows above the bar with the percentage."],
    ["color", "primary", "Any colour."],
  ],
  a11y: ['<b>Value.</b> It has <code>role="progressbar"</code> with the value, so screen readers read "80 percent".', "<b>Label.</b> Always give it one."],
  source: `{{-- Progress bar: <x-pt.progress label="Upload" :value="40" />. Docs: /components/progress --}}
@props(['value' => 0, 'max' => 100, 'label' => null, 'color' => 'primary'])

@php $percent = $max > 0 ? max(0, min(100, round($value / $max * 100))) : 0; @endphp

<div class="ui-stack-xs">
    @if ($label)
        <div class="ui-spread ui-help"><span>{{ $label }}</span><span>{{ $percent }}%</span></div>
    @endif
    <div role="progressbar" @if ($label) aria-label="{{ $label }}" @endif aria-valuenow="{{ $value }}" aria-valuemin="0" aria-valuemax="{{ $max }}"
        {{ $attributes->class(['ui-progress', 'ui-progress-' . $color => $color !== 'primary']) }}>
        <div class="ui-progress-bar" style="width: {{ $percent }}%"></div>
    </div>
</div>
`,
};

export const ALERT: UiComponent = {
  id: "alert",
  name: "Alert",
  group: "feedback",
  tag: "x-pt.alert",
  lede: "A message in the page, with an icon that matches its colour.",
  uses: ["icon", "button"],
  icons: ["info", "check-circle", "warning", "warning-circle", "x"],
  examples: [
    {
      id: "colours",
      title: "Colours",
      text: "It's <code>info</code> by default. <code>success</code>, <code>warning</code> and <code>danger</code> each get their own icon.",
      column: true,
      blade: `<x-pt.alert>Orders placed after 3 pm ship the next day.</x-pt.alert>\n<x-pt.alert color="success">Order #1042 is saved.</x-pt.alert>\n<x-pt.alert color="warning">Only 2 left in stock.</x-pt.alert>\n<x-pt.alert color="danger">The card was declined.</x-pt.alert>`,
      html: `<div class="d-grid gap-2">\n${[
        ["info", "info", "Orders placed after 3 pm ship the next day."],
        ["success", "check-circle", "Order #1042 is saved."],
        ["warning", "warning", "Only 2 left in stock."],
        ["danger", "warning-circle", "The card was declined."],
      ]
        .map(([c, i, t]) => `  <div class="ui-alert${c === "info" ? "" : ` ui-alert-${c}`}" role="${c === "danger" ? "alert" : "status"}">\n    ${svg(i)}\n    <div class="ui-alert-body">${t}</div>\n  </div>`)
        .join("\n")}\n</div>`,
    },
    {
      id: "title",
      title: "With a title and a button",
      text: "A <code>title</code> shows in bold. Anything else, like a button, goes in the message.",
      column: true,
      blade: `<x-pt.alert color="danger" title="Payment failed">\n    The card for order #1039 was declined.\n    <x-pt.button variant="link" color="danger">Try another card</x-pt.button>\n</x-pt.alert>`,
      html: `<div class="ui-alert ui-alert-danger" role="alert">\n  ${svg("warning-circle")}\n  <div class="ui-alert-body">\n    <p class="ui-alert-title">Payment failed</p>\n    The card for order #1039 was declined.\n    ${btnHtml({ label: "Try another card", variant: "link", color: "danger" })}\n  </div>\n</div>`,
    },
    {
      id: "dismissible",
      title: "Can be closed",
      text: "<code>dismissible</code> adds a close button, using Bootstrap's JavaScript.",
      column: true,
      blade: `<x-pt.alert color="success" dismissible>Your changes are saved.</x-pt.alert>`,
      html: `<div class="ui-alert ui-alert-success" role="status" id="saved-alert">\n  ${svg("check-circle")}\n  <div class="ui-alert-body">Your changes are saved.</div>\n  ${btnHtml({ label: "Close", icon: "x", iconOnly: true, variant: "ghost", size: "sm", attrs: 'data-bs-dismiss="alert" data-bs-target="#saved-alert"' })}\n</div>`,
    },
  ],
  options: [
    ["color", "info", "<code>info</code>, <code>success</code>, <code>warning</code> or <code>danger</code>, or any colour."],
    ["title", "none", "A bold first line."],
    ["icon", "by colour", "Another icon name, or <code>false</code> for none."],
    ["dismissible", "false", "Adds a close button. Needs Bootstrap's JavaScript."],
  ],
  a11y: [
    '<b>Danger first.</b> Danger alerts have <code>role="alert"</code>, so screen readers read them straight away. Others use <code>role="status"</code> and are read when the reader is free.',
    "<b>Close button.</b> It's labelled Close.",
  ],
  source: `{{-- Alert: <x-pt.alert color="success">Saved.</x-pt.alert>. Docs: /components/alert --}}
@props(['color' => 'info', 'title' => null, 'icon' => null, 'dismissible' => false])

@php
    $icons = ['info' => 'info', 'success' => 'check-circle', 'warning' => 'warning', 'danger' => 'warning-circle'];
    $iconName = $icon === false ? null : ($icon ?? ($icons[$color] ?? 'info'));
    $id = $attributes->get('id', 'alert-' . \\Illuminate\\Support\\Str::random(6));
@endphp

<div id="{{ $id }}" role="{{ $color === 'danger' ? 'alert' : 'status' }}" {{ $attributes->except('id')->class(['ui-alert', 'ui-alert-' . $color => $color !== 'info']) }}>
    @if ($iconName)
        <x-pt.icon :name="$iconName" />
    @endif
    <div class="ui-alert-body">
        @if ($title)
            <p class="ui-alert-title">{{ $title }}</p>
        @endif
        {{ $slot }}
    </div>
    @if ($dismissible)
        <x-pt.button variant="ghost" size="sm" icon="x" label="Close" data-bs-dismiss="alert" data-bs-target="#{{ $id }}" />
    @endif
</div>
`,
};

export const SPINNER: UiComponent = {
  id: "spinner",
  name: "Spinner",
  group: "feedback",
  tag: "x-pt.spinner",
  lede: "Shows that something is loading.",
  examples: [
    {
      id: "basic",
      title: "Sizes and colours",
      text: "It takes the text colour and size around it. Use <code>size=\"lg\"</code> for a page section that's loading. In a button, <code>x-pt.button loading</code> adds one for you.",
      blade: `<x-pt.spinner />\n<x-pt.spinner class="ui-text-primary" />\n<x-pt.spinner size="lg" class="ui-text-primary" label="Loading orders" />`,
      html: `<div class="d-flex align-items-center gap-3">\n  <span class="ui-spinner" role="status"><span class="visually-hidden">Loading…</span></span>\n  <span class="ui-spinner ui-text-primary" role="status"><span class="visually-hidden">Loading…</span></span>\n  <span class="ui-spinner ui-spinner-lg ui-text-primary" role="status"><span class="visually-hidden">Loading orders</span></span>\n</div>`,
    },
  ],
  options: [["size", "normal", "<code>lg</code> for a bigger spinner."], ["label", "Loading…", "What's loading, for screen readers."]],
  a11y: ['<b>Status.</b> It has <code>role="status"</code> and hidden text, so screen readers say what\'s loading.', "<b>Less motion.</b> When the device asks for less motion, it turns slowly."],
  source: `{{-- Spinner: <x-pt.spinner label="Loading orders" />. Docs: /components/spinner --}}
@props(['size' => null, 'label' => 'Loading…'])

<span role="status" {{ $attributes->class(['ui-spinner', 'ui-spinner-' . $size => $size]) }}><span class="ui-sr-only">{{ $label }}</span></span>
`,
};
