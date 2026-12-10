import { btnHtml } from "./button";

import type { UiComponent } from "./types";

/** The <head> both page layouts share. */
const HEAD = `    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $title ? $title . ' · ' : '' }}{{ config('app.name') }}</title>
    {{-- Bootstrap, then ui.css and ui.js. With Vite, load Bootstrap with @vite instead of the two CDN lines. --}}
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css">
    <link rel="stylesheet" href="{{ asset('css/ui.css') }}">
    <script src="{{ asset('js/ui.js') }}" defer></script>
    <script>document.documentElement.dataset.bsTheme = localStorage.getItem('theme') || 'light';</script>
    {{ $head }}`;
const BS_JS = `<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js"></script>`;

export const PAGE_HEADER: UiComponent = {
  id: "page-header",
  name: "Page header",
  group: "layout",
  tag: "x-pt.page-header",
  lede: "The title row at the top of a page, with buttons on the right.",
  uses: ["button"],
  examples: [
    {
      id: "basic",
      title: "With a button",
      text: "A <code>title</code>, an optional <code>description</code>, and buttons in the <code>actions</code> slot. Every page gets the same heading size and spacing.",
      blade: `<x-pt.page-header title="Orders" description="12 waiting to ship">\n    <x-slot:actions>\n        <x-pt.button variant="outline" color="secondary" icon="download">Export</x-pt.button>\n        <x-pt.button icon="plus">New order</x-pt.button>\n    </x-slot:actions>\n</x-pt.page-header>`,
      html: `<div class="ui-page-header">\n  <div>\n    <h1 class="ui-page-title">Orders</h1>\n    <p class="ui-page-text">12 waiting to ship</p>\n  </div>\n  <div class="ui-page-actions">\n    ${btnHtml({ label: "Export", variant: "outline", color: "secondary", icon: "download" })}\n    ${btnHtml({ label: "New order", icon: "plus" })}\n  </div>\n</div>`,
    },
  ],
  options: [
    ["title", "required", "The page's heading, an <code>&lt;h1&gt;</code>."],
    ["description", "none", "One line under the heading."],
    ["actions (slot)", "none", "Buttons on the right. On phones they wrap under the title."],
  ],
  a11y: ["<b>One h1.</b> The title is the page's only <code>&lt;h1&gt;</code>."],
  source: `{{-- Page header: <x-pt.page-header title="Orders">…</x-pt.page-header>. Docs: /components/page-header --}}
@props(['title', 'description' => null, 'actions' => null])

<div {{ $attributes->class(['ui-page-header']) }}>
    <div>
        <h1 class="ui-page-title">{{ $title }}</h1>
        @if ($description)
            <p class="ui-page-text">{{ $description }}</p>
        @endif
    </div>
    @if ($actions)
        <div class="ui-page-actions">{{ $actions }}</div>
    @endif
</div>
`,
};

export const LAYOUT: UiComponent = {
  id: "layout",
  name: "Page layout",
  group: "layout",
  tag: "x-pt.layout",
  lede: "The outside of every page: top bar, flash messages and a light/dark switch.",
  uses: ["navbar", "button", "flash"],
  icons: ["list", "moon"],
  examples: [
    {
      id: "basic",
      title: "A page",
      text: "Wrap each page in it. It loads Bootstrap, ui.css and ui.js, and the light/dark switch remembers the choice. Links go in the <code>nav</code> slot, and everything else is the page.",
      blade: `<x-pt.layout title="Orders">\n    <x-slot:nav>\n        <x-pt.nav-link href="/orders">Orders</x-pt.nav-link>\n        <x-pt.nav-link href="/customers">Customers</x-pt.nav-link>\n    </x-slot:nav>\n\n    <x-pt.page-header title="Orders" />\n    <x-pt.card title="Order #1042" description="3 items · RM 248.00" />\n</x-pt.layout>`,
      html: `<div class="ui-shell">\n  <nav class="navbar navbar-expand-md ui-navbar">\n    <div class="container">\n      <a class="navbar-brand" href="/">Order desk</a>\n      <div class="navbar-nav me-auto gap-1">\n        <a href="/orders" class="ui-nav-link" aria-current="page">Orders</a>\n        <a href="/customers" class="ui-nav-link">Customers</a>\n      </div>\n      ${btnHtml({ label: "Switch light and dark", icon: "moon", iconOnly: true, variant: "ghost", tip: "bottom" })}\n    </div>\n  </nav>\n  <main class="container py-4">\n    <div class="ui-page-header"><div><h1 class="ui-page-title">Orders</h1></div></div>\n    <div class="ui-card">\n      <h3 class="ui-card-title">Order #1042</h3>\n      <p class="ui-card-text">3 items · RM 248.00</p>\n    </div>\n  </main>\n</div>`,
    },
  ],
  options: [
    ["title", "app name", "Text in the browser tab."],
    ["nav (slot)", "none", "Links in the top bar. Use <code>x-pt.nav-link</code>."],
    ["actions (slot)", "none", "Buttons on the right of the top bar."],
    ["head (slot)", "none", "Extra lines for <code>&lt;head&gt;</code>, like more CSS."],
  ],
  a11y: ["<b>Structure.</b> The page has one <code>&lt;main&gt;</code>, a language from your app's locale, and a labelled light/dark button."],
  source: `{{-- The outside of every page: <x-pt.layout title="Orders">…</x-pt.layout>. Docs: /components/layout --}}
@props(['title' => null, 'nav' => null, 'actions' => null, 'head' => null])

<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
${HEAD}
</head>
<body class="ui-shell">
    <x-pt.navbar>
        {{ $nav }}
        <x-slot:actions>
            {{ $actions }}
            <x-pt.button variant="ghost" icon="moon" label="Switch light and dark" class="ui-tooltip-bottom"
                onclick="const d = document.documentElement; d.dataset.bsTheme = d.dataset.bsTheme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', d.dataset.bsTheme)" />
        </x-slot:actions>
    </x-pt.navbar>
    <main class="ui-main">
        <x-pt.flash />
        {{ $slot }}
    </main>
    ${BS_JS}
</body>
</html>
`,
};

export const AUTH_LAYOUT: UiComponent = {
  id: "auth-layout",
  name: "Login page layout",
  group: "layout",
  tag: "x-pt.auth-layout",
  lede: "A page with one centred card, for login and sign-up.",
  uses: ["flash"],
  examples: [
    {
      id: "basic",
      title: "Log in",
      text: "The <code>heading</code> goes at the top of the card, and the <code>footer</code> slot under it. It loads Bootstrap and ui.css, like the page layout.",
      blade: `<x-pt.auth-layout title="Log in" heading="Welcome back">\n    <form method="POST" action="/login" class="d-grid gap-3">\n        @csrf\n        <x-pt.input name="email" label="Email" type="email" />\n        <x-pt.input name="password" label="Password" type="password" />\n        <x-pt.button type="submit" block>Log in</x-pt.button>\n    </form>\n    <x-slot:footer>No account yet? <a href="/register">Sign up</a></x-slot:footer>\n</x-pt.auth-layout>`,
      html: `<main class="ui-auth">\n  <div class="ui-auth-box">\n    <a href="/" class="ui-auth-brand">Order desk</a>\n    <div class="ui-card">\n      <h1 class="ui-card-title">Welcome back</h1>\n      <form method="POST" action="/login" class="d-grid gap-3">\n        <div class="ui-field"><label for="email" class="ui-label">Email</label><input type="email" id="email" name="email" class="ui-input"></div>\n        <div class="ui-field"><label for="password" class="ui-label">Password</label><input type="password" id="password" name="password" class="ui-input"></div>\n        ${btnHtml({ label: "Log in", type: "submit", block: true })}\n      </form>\n    </div>\n    <p class="ui-auth-foot">No account yet? <a href="/register">Sign up</a></p>\n  </div>\n</main>`,
    },
  ],
  options: [
    ["title", "app name", "Text in the browser tab."],
    ["heading", "none", "The heading at the top of the card."],
    ["footer (slot)", "none", "Text under the card, like a link to sign up."],
  ],
  a11y: ["<b>One h1.</b> The card's heading is the page's <code>&lt;h1&gt;</code>."],
  source: `{{-- A page with one centred card, for login and register: <x-pt.auth-layout heading="Log in">…</x-pt.auth-layout>. Docs: /components/auth-layout --}}
@props(['title' => null, 'heading' => null, 'footer' => null, 'head' => null])

<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
${HEAD}
</head>
<body>
    <main class="ui-auth">
        <div class="ui-auth-box">
            <a href="{{ url('/') }}" class="ui-auth-brand">{{ config('app.name') }}</a>
            <div class="ui-card">
                @if ($heading)
                    <h1 class="ui-card-title">{{ $heading }}</h1>
                @endif
                <x-pt.flash />
                {{ $slot }}
            </div>
            @if ($footer)
                <p class="ui-auth-foot">{{ $footer }}</p>
            @endif
        </div>
    </main>
    ${BS_JS}
</body>
</html>
`,
};

export const OFFCANVAS: UiComponent = {
  id: "offcanvas",
  name: "Side panel",
  group: "layout",
  tag: "x-pt.offcanvas",
  lede: "A panel that slides in from the side, using Bootstrap's JavaScript.",
  uses: ["button"],
  icons: ["x"],
  examples: [
    {
      id: "basic",
      title: "Filters",
      text: 'For filters or a phone menu. Point a button at its <code>id</code> with <code>data-bs-toggle="offcanvas"</code>. The preview draws it open, in place.',
      blade: `<x-pt.button variant="outline" color="secondary" icon="sliders-horizontal" data-bs-toggle="offcanvas" data-bs-target="#filters">Filters</x-pt.button>\n\n<x-pt.offcanvas id="filters" title="Filters">\n    <x-pt.select name="status" label="Status" :options="['paid' => 'Paid', 'pending' => 'Pending']" />\n</x-pt.offcanvas>`,
      html: `${btnHtml({ label: "Filters", variant: "outline", color: "secondary", icon: "sliders-horizontal", attrs: 'data-bs-toggle="offcanvas" data-bs-target="#filters"' })}\n\n<div class="offcanvas offcanvas-end ui-panel" tabindex="-1" id="filters" aria-labelledby="filters-title">\n  <div class="offcanvas-header">\n    <h2 class="ui-panel-title" id="filters-title">Filters</h2>\n    ${btnHtml({ label: "Close", icon: "x", iconOnly: true, variant: "ghost", size: "sm", tip: "left", attrs: 'data-bs-dismiss="offcanvas"' }).replace('class="ui-btn', 'class="ms-auto ui-btn')}\n  </div>\n  <div class="offcanvas-body">…</div>\n</div>`,
      preview: `<div class="offcanvas offcanvas-end ui-panel show position-static" style="visibility: visible; transform: none; height: auto; max-width: 22rem; width: 100%">\n  <div class="offcanvas-header">\n    <h2 class="ui-panel-title">Filters</h2>\n    ${btnHtml({ label: "Close", icon: "x", iconOnly: true, variant: "ghost", size: "sm", tip: "left" }).replace('class="ui-btn', 'class="ms-auto ui-btn')}\n  </div>\n  <div class="offcanvas-body">\n    <div class="ui-field"><label for="status" class="ui-label">Status</label><select id="status" class="ui-input"><option>Paid</option><option>Pending</option></select></div>\n  </div>\n</div>`,
    },
  ],
  options: [
    ["id", "required", 'A unique name. The button uses it: <code>data-bs-target="#filters"</code>.'],
    ["title", "required", "The panel's heading."],
    ["placement", "end", "<code>end</code> (right), <code>start</code> (left), <code>top</code> or <code>bottom</code>."],
  ],
  a11y: ["<b>Focus.</b> Bootstrap's JavaScript keeps focus inside while it's open, and closes it with Escape.", "<b>Name.</b> The title names the panel for screen readers."],
  source: `{{-- Panel that slides in (Bootstrap's JavaScript): <x-pt.offcanvas id="filters" title="Filters">…</x-pt.offcanvas>. Docs: /components/offcanvas --}}
@props(['id', 'title', 'placement' => 'end'])

<div tabindex="-1" id="{{ $id }}" aria-labelledby="{{ $id }}-title" {{ $attributes->class(['offcanvas offcanvas-' . $placement . ' ui-panel']) }}>
    <div class="offcanvas-header">
        <h2 class="ui-panel-title" id="{{ $id }}-title">{{ $title }}</h2>
        <x-pt.button variant="ghost" size="sm" icon="x" label="Close" class="ms-auto ui-tooltip-left" data-bs-dismiss="offcanvas" />
    </div>
    <div class="offcanvas-body">
        {{ $slot }}
    </div>
</div>
`,
};

export const DIVIDER: UiComponent = {
  id: "divider",
  name: "Divider",
  group: "layout",
  tag: "x-pt.divider",
  lede: 'A line between parts of a page, with optional text like "or".',
  examples: [
    {
      id: "basic",
      title: "Plain and with text",
      text: "Empty, it's a plain line. With text, the text sits in the middle.",
      column: true,
      blade: `<x-pt.divider />\n<x-pt.divider>or</x-pt.divider>`,
      html: `<hr class="ui-divider">\n<div class="ui-divider" role="separator">or</div>`,
    },
  ],
  options: [],
  a11y: ['<b>Separator.</b> With text it has <code>role="separator"</code>. A plain one is an <code>&lt;hr&gt;</code>.'],
  source: `{{-- A line, with optional text in the middle: <x-pt.divider>or</x-pt.divider>. Docs: /components/divider --}}
@props([])

@if ($slot->isEmpty())
    <hr {{ $attributes->class(['ui-divider']) }}>
@else
    <div role="separator" {{ $attributes->class(['ui-divider']) }}>{{ $slot }}</div>
@endif
`,
};

