import { btnHtml } from "./button";
import { svg } from "./icons";
import type { UiComponent } from "./types";

export const NAVBAR: UiComponent = {
  id: "navbar",
  name: "Top bar",
  group: "navigation",
  tag: "x-pt.navbar",
  lede: "The bar across the top of the app, with your app's name and links.",
  uses: ["button", "nav-link"],
  icons: ["list"],
  examples: [
    {
      id: "basic",
      title: "With links and a button",
      text: "Links go in the slot, and buttons in <code>actions</code>. From the <code>expand</code> width up they sit in a row; below it they fold into a menu button, using Bootstrap's JavaScript.",
      blade: `<x-pt.navbar brand="Order desk">\n    <x-pt.nav-link href="/orders" active>Orders</x-pt.nav-link>\n    <x-pt.nav-link href="/customers">Customers</x-pt.nav-link>\n    <x-pt.nav-link href="/reports">Reports</x-pt.nav-link>\n    <x-slot:actions>\n        <x-pt.button size="sm" icon="plus">New order</x-pt.button>\n    </x-slot:actions>\n</x-pt.navbar>`,
      html: `<nav class="navbar navbar-expand-md ui-navbar">\n  <div class="container">\n    <a class="navbar-brand" href="/">Order desk</a>\n    ${btnHtml({ label: "Open the menu", icon: "list", iconOnly: true, variant: "ghost", tip: "bottom", attrs: 'data-bs-toggle="collapse" data-bs-target="#main-nav" aria-controls="main-nav" aria-expanded="false"' }).replace('class="ui-btn', 'class="d-md-none ui-btn')}\n    <div class="collapse navbar-collapse" id="main-nav">\n      <div class="navbar-nav me-auto gap-1 py-2 py-md-0">\n        <a href="/orders" class="ui-nav-link" aria-current="page">Orders</a>\n        <a href="/customers" class="ui-nav-link">Customers</a>\n        <a href="/reports" class="ui-nav-link">Reports</a>\n      </div>\n      <div class="d-flex align-items-center gap-2 pb-2 pb-md-0">\n        ${btnHtml({ label: "New order", size: "sm", icon: "plus" })}\n      </div>\n    </div>\n  </div>\n</nav>`,
    },
  ],
  options: [
    ["brand", "app name", "The name on the left."],
    ["href", "home page", "Where the name links to."],
    ["expand", "md", "The width from which the links sit in a row: <code>sm</code>, <code>md</code>, <code>lg</code> or <code>xl</code>."],
    ["actions (slot)", "none", "Buttons on the right."],
  ],
  a11y: ["<b>Menu button.</b> It has a label and <code>aria-expanded</code>.", '<b>Current page.</b> Its link has <code>aria-current="page"</code>.'],
  source: `{{-- Top bar with links that fold into a menu on phones (Bootstrap's JavaScript). Docs: /components/navbar --}}
@props(['brand' => config('app.name'), 'href' => url('/'), 'expand' => 'md', 'actions' => null])

@php $id = $attributes->get('id', 'main-nav'); @endphp

<nav {{ $attributes->except('id')->class(['navbar navbar-expand-' . $expand . ' ui-navbar']) }}>
    <div class="container">
        <a class="navbar-brand" href="{{ $href }}">{{ $brand }}</a>
        <x-pt.button variant="ghost" icon="list" label="Open the menu" class="ui-tooltip-bottom d-{{ $expand }}-none"
            data-bs-toggle="collapse" data-bs-target="#{{ $id }}" aria-controls="{{ $id }}" aria-expanded="false" />
        <div class="collapse navbar-collapse" id="{{ $id }}">
            <div class="navbar-nav me-auto gap-1 py-2 py-{{ $expand }}-0">{{ $slot }}</div>
            @if ($actions)
                <div class="d-flex align-items-center gap-2 pb-2 pb-{{ $expand }}-0">{{ $actions }}</div>
            @endif
        </div>
    </div>
</nav>
`,
};

export const NAV_LINK: UiComponent = {
  id: "nav-link",
  name: "Nav link",
  group: "navigation",
  tag: "x-pt.nav-link",
  lede: "A link for the top bar or sidebar that marks the current page.",
  uses: ["icon"],
  examples: [
    {
      id: "basic",
      title: "With icons",
      text: "It's marked as current when its address matches the page. Force it with <code>:active=\"true\"</code>.",
      blade: `<div class="d-grid gap-1" style="max-width: 16rem">\n    <x-pt.nav-link href="/dashboard" icon="squares-four" active>Dashboard</x-pt.nav-link>\n    <x-pt.nav-link href="/orders" icon="package">Orders</x-pt.nav-link>\n    <x-pt.nav-link href="/customers" icon="users">Customers</x-pt.nav-link>\n</div>`,
      html: `<div class="d-grid gap-1" style="max-width: 16rem">\n  <a href="/dashboard" class="ui-nav-link" aria-current="page">${svg("squares-four")}Dashboard</a>\n  <a href="/orders" class="ui-nav-link">${svg("package")}Orders</a>\n  <a href="/customers" class="ui-nav-link">${svg("users")}Customers</a>\n</div>`,
    },
  ],
  options: [
    ["href", "required", "Where it goes."],
    ["icon", "none", "An icon before the text."],
    ["active", "auto", "On when the address matches the current page. Set it to force it on or off."],
  ],
  a11y: ['<b>Current page.</b> Its link has <code>aria-current="page"</code>.'],
  source: `{{-- Nav link that marks the current page: <x-pt.nav-link href="/orders">Orders</x-pt.nav-link>. Docs: /components/nav-link --}}
@props(['href', 'icon' => null, 'active' => null])

@php $isActive = $active ?? url()->current() === url($href); @endphp

<a href="{{ $href }}" @if ($isActive) aria-current="page" @endif {{ $attributes->class(['ui-nav-link']) }}>
    @if ($icon) <x-pt.icon :name="$icon" /> @endif
    {{ $slot }}
</a>
`,
};

export const SIDEBAR: UiComponent = {
  id: "sidebar",
  name: "Sidebar",
  group: "navigation",
  tag: "x-pt.sidebar",
  lede: "A side menu for admin pages, filled with nav links.",
  uses: ["nav-link"],
  examples: [
    {
      id: "basic",
      title: "Next to the page",
      text: "Put it in the first column of a Bootstrap row, beside the content. A <code>title</code> adds a small heading.",
      blade: `<div class="row g-3">\n    <div class="col-md-4 col-lg-3">\n        <x-pt.sidebar title="Shop">\n            <x-pt.nav-link href="/orders" icon="package" active>Orders</x-pt.nav-link>\n            <x-pt.nav-link href="/products" icon="shopping-cart">Products</x-pt.nav-link>\n            <x-pt.nav-link href="/settings" icon="gear">Settings</x-pt.nav-link>\n        </x-pt.sidebar>\n    </div>\n    <div class="col-md-8 col-lg-9">…</div>\n</div>`,
      html: `<div class="row g-3">\n  <div class="col-md-4 col-lg-3">\n    <nav class="ui-sidebar" aria-label="Sidebar">\n      <p class="ui-sidebar-title">Shop</p>\n      <a href="/orders" class="ui-nav-link" aria-current="page">${svg("package")}Orders</a>\n      <a href="/products" class="ui-nav-link">${svg("shopping-cart")}Products</a>\n      <a href="/settings" class="ui-nav-link">${svg("gear")}Settings</a>\n    </nav>\n  </div>\n  <div class="col-md-8 col-lg-9"><div class="ui-card h-100"><p class="ui-card-text">Page content</p></div></div>\n</div>`,
    },
  ],
  options: [
    ["title", "none", "A small heading above the links."],
    ["label", "Sidebar", "Name for screen readers."],
  ],
  a11y: ["<b>Landmark.</b> It's a <code>&lt;nav&gt;</code> with a label, so screen readers can jump to it."],
  source: `{{-- Side menu. Fill it with x-pt.nav-link. Docs: /components/sidebar --}}
@props(['title' => null, 'label' => 'Sidebar'])

<nav aria-label="{{ $label }}" {{ $attributes->class(['ui-sidebar']) }}>
    @if ($title)
        <p class="ui-sidebar-title">{{ $title }}</p>
    @endif
    {{ $slot }}
</nav>
`,
};

export const BREADCRUMB: UiComponent = {
  id: "breadcrumb",
  name: "Breadcrumb",
  group: "navigation",
  tag: "x-pt.breadcrumb",
  lede: "Where the page sits, like Orders / #1042 / Edit.",
  examples: [
    {
      id: "basic",
      title: "Basic",
      text: "Give the items as <code>text => link</code>, in order. The last one is the current page and needs no link.",
      blade: `<x-pt.breadcrumb :items="['Orders' => '/orders', '#1042' => '/orders/1042', 'Edit' => null]" />`,
      html: `<nav aria-label="Breadcrumb">\n  <ol class="ui-breadcrumb">\n    <li><a href="/orders">Orders</a></li>\n    <li><a href="/orders/1042">#1042</a></li>\n    <li><span aria-current="page">Edit</span></li>\n  </ol>\n</nav>`,
    },
  ],
  options: [["items", "[]", "<code>text => link</code>, in order."]],
  a11y: ['<b>Landmark.</b> It\'s a <code>&lt;nav aria-label="Breadcrumb"&gt;</code>, and the current page is marked.'],
  source: `{{-- Breadcrumb: <x-pt.breadcrumb :items="['Orders' => route('orders.index'), 'Edit' => null]" />. Docs: /components/breadcrumb --}}
@props(['items' => []])

<nav aria-label="Breadcrumb" {{ $attributes }}>
    <ol class="ui-breadcrumb">
        @foreach ($items as $text => $url)
            @if ($loop->last || ! $url)
                <li><span @if ($loop->last) aria-current="page" @endif>{{ $text }}</span></li>
            @else
                <li><a href="{{ $url }}">{{ $text }}</a></li>
            @endif
        @endforeach
    </ol>
</nav>
`,
};

export const TABS: UiComponent = {
  id: "tabs",
  name: "Tabs",
  group: "navigation",
  tag: "x-pt.tabs",
  lede: "Links that look like tabs, one page per tab.",
  examples: [
    {
      id: "underline",
      title: "Underline",
      text: "For pages with several parts, like Details, Items and History. Each tab is its own page, so it needs no JavaScript and the back button works. The open tab is found from the address, or set it with <code>active</code>.",
      blade: `<x-pt.tabs active="Items" :items="['Details' => '/orders/1042', 'Items' => '/orders/1042/items', 'History' => '/orders/1042/history']" />`,
      html: `<nav class="ui-tabs" aria-label="Sections">\n  <a href="/orders/1042" class="ui-tab">Details</a>\n  <a href="/orders/1042/items" class="ui-tab" aria-current="page">Items</a>\n  <a href="/orders/1042/history" class="ui-tab">History</a>\n</nav>`,
    },
    {
      id: "pills",
      title: "Pills",
      text: '<code>variant="pills"</code> makes a compact switch, like a filter above a list.',
      blade: `<x-pt.tabs variant="pills" active="Paid" :items="['All' => '?status=all', 'Paid' => '?status=paid', 'Pending' => '?status=pending']" />`,
      html: `<nav class="ui-tabs ui-tabs-pills" aria-label="Sections">\n  <a href="?status=all" class="ui-tab">All</a>\n  <a href="?status=paid" class="ui-tab" aria-current="page">Paid</a>\n  <a href="?status=pending" class="ui-tab">Pending</a>\n</nav>`,
    },
  ],
  options: [
    ["items", "[]", "<code>text => link</code>."],
    ["active", "auto", "The text of the open tab. By default it matches the current address."],
    ["variant", "underline", "<code>underline</code> or <code>pills</code>."],
    ["label", "Sections", "Name for screen readers."],
  ],
  a11y: ['<b>Links.</b> They sit in a <code>&lt;nav&gt;</code>, and the open one has <code>aria-current="page"</code>.'],
  source: `{{-- Tabs made of links: <x-pt.tabs :items="['Details' => $url]" />. Docs: /components/tabs --}}
@props(['items' => [], 'active' => null, 'variant' => 'underline', 'label' => 'Sections'])

<nav aria-label="{{ $label }}" {{ $attributes->class(['ui-tabs', 'ui-tabs-pills' => $variant === 'pills']) }}>
    @foreach ($items as $text => $url)
        @php $on = $active !== null ? $active === $text : url()->current() === url($url); @endphp
        <a href="{{ $url }}" class="ui-tab" @if ($on) aria-current="page" @endif>{{ $text }}</a>
    @endforeach
</nav>
`,
};

export const PAGINATION: UiComponent = {
  id: "pagination",
  name: "Pagination",
  group: "navigation",
  tag: "x-pt.pagination",
  lede: "Page numbers under a list, in your theme.",
  uses: ["icon"],
  icons: ["caret-left", "caret-right"],
  examples: [
    {
      id: "basic",
      title: "Under a list",
      text: "Give it what <code>->paginate()</code> or <code>->simplePaginate()</code> returned. On phones, Previous and Next shrink to arrows, and the numbers become Page 2 of 10. That needs ui.css 2.4 or later.",
      blade: `<x-pt.pagination :paginator="$orders" />`,
      html: `<nav aria-label="Pages" class="d-flex flex-wrap align-items-center justify-content-between gap-2">\n  <p class="ui-help mb-0">Showing 11 to 20 of 95</p>\n  <ul class="ui-pagination">\n    <li><a class="ui-page" href="?page=1" rel="prev" aria-label="Previous page">${svg("caret-left")}<span class="d-none d-sm-inline">Previous</span></a></li>\n    <li class="ui-page-n"><a class="ui-page" href="?page=1">1</a></li>\n    <li class="ui-page-n"><span class="ui-page" aria-current="page">2</span></li>\n    <li class="ui-page-n"><a class="ui-page" href="?page=3">3</a></li>\n    <li class="ui-page-n"><span class="ui-page ui-page-gap">…</span></li>\n    <li class="ui-page-n"><a class="ui-page" href="?page=10">10</a></li>\n    <li class="ui-page-count" style="display: none">Page 2 of 10</li>\n    <li><a class="ui-page" href="?page=3" rel="next" aria-label="Next page"><span class="d-none d-sm-inline">Next</span>${svg("caret-right")}</a></li>\n  </ul>\n</nav>`,
    },
  ],
  options: [
    ["paginator", "required", "What <code>->paginate()</code> or <code>->simplePaginate()</code> returned. Nothing shows when there's only one page."],
    ["info", "true", "The Showing 11 to 20 of 95 line. <code>false</code> leaves it out, when something else says it, like <code>x-pt.table-footer</code>."],
  ],
  a11y: ['<b>Landmark.</b> It\'s a <code>&lt;nav aria-label="Pages"&gt;</code>. The current page has <code>aria-current="page"</code>, and the arrows have labels.'],
  source: `{{-- Page links for ->paginate() results: <x-pt.pagination :paginator="$orders" />. Docs: /components/pagination --}}
@props(['paginator', 'info' => true])

@php $full = $paginator instanceof \\Illuminate\\Contracts\\Pagination\\LengthAwarePaginator; @endphp

@if ($paginator->hasPages())
    <nav aria-label="Pages" {{ $attributes->class(['ui-pager']) }}>
        @if ($full && $info)
            <p class="ui-help">Showing {{ $paginator->firstItem() }} to {{ $paginator->lastItem() }} of {{ $paginator->total() }}</p>
        @endif
        <ul class="ui-pagination">
            <li>
                @if ($paginator->onFirstPage())
                    <span class="ui-page" aria-disabled="true"><x-pt.icon name="caret-left" /><span class="ui-page-label">Previous</span></span>
                @else
                    <a class="ui-page" href="{{ $paginator->previousPageUrl() }}" rel="prev" aria-label="Previous page"><x-pt.icon name="caret-left" /><span class="ui-page-label">Previous</span></a>
                @endif
            </li>
            @if ($full)
                @foreach ($paginator->onEachSide(1)->linkCollection()->slice(1, -1) as $link)
                    <li class="ui-page-n">
                        @if ($link['url'] === null)
                            <span class="ui-page ui-page-gap">…</span>
                        @elseif ($link['active'])
                            <span class="ui-page" aria-current="page">{{ $link['label'] }}</span>
                        @else
                            <a class="ui-page" href="{{ $link['url'] }}">{{ $link['label'] }}</a>
                        @endif
                    </li>
                @endforeach
                <li class="ui-page-count" style="display: none">Page {{ $paginator->currentPage() }} of {{ $paginator->lastPage() }}</li>
            @endif
            <li>
                @if ($paginator->hasMorePages())
                    <a class="ui-page" href="{{ $paginator->nextPageUrl() }}" rel="next" aria-label="Next page"><span class="ui-page-label">Next</span><x-pt.icon name="caret-right" /></a>
                @else
                    <span class="ui-page" aria-disabled="true"><span class="ui-page-label">Next</span><x-pt.icon name="caret-right" /></span>
                @endif
            </li>
        </ul>
    </nav>
@endif
`,
};

export const STEPS: UiComponent = {
  id: "steps",
  name: "Steps",
  group: "navigation",
  tag: "x-pt.steps",
  lede: "Progress through a form in steps, like Customer, Items and Payment.",
  uses: ["icon"],
  icons: ["check"],
  examples: [
    {
      id: "basic",
      title: "On step 2 of 3",
      text: "Steps before the <code>current</code> one get a tick.",
      blade: `<x-pt.steps :steps="['Customer', 'Items', 'Payment']" :current="2" />`,
      html: `<ol class="ui-steps">\n  <li class="ui-step is-done"><span class="ui-step-num">${svg("check")}</span><span>Customer <span class="visually-hidden">(done)</span></span></li>\n  <li class="ui-step-line is-done" role="presentation"></li>\n  <li class="ui-step" aria-current="step"><span class="ui-step-num">2</span><span>Items</span></li>\n  <li class="ui-step-line" role="presentation"></li>\n  <li class="ui-step"><span class="ui-step-num">3</span><span>Payment</span></li>\n</ol>`,
    },
  ],
  options: [
    ["steps", "[]", "The step names, in order."],
    ["current", "1", "The step the user is on, counting from 1."],
  ],
  a11y: ['<b>Current step.</b> It has <code>aria-current="step"</code>, and finished steps say "(done)" to screen readers.'],
  source: `{{-- Progress through a form in steps: <x-pt.steps :steps="['Customer', 'Items', 'Payment']" :current="2" />. Docs: /components/steps --}}
@props(['steps' => [], 'current' => 1])

<ol {{ $attributes->class(['ui-steps']) }}>
    @foreach ($steps as $label)
        @php
            $n = $loop->iteration;
            $done = $n < (int) $current;
        @endphp
        <li @class(['ui-step', 'is-done' => $done]) @if ($n === (int) $current) aria-current="step" @endif>
            <span class="ui-step-num">
                @if ($done) <x-pt.icon name="check" /> @else {{ $n }} @endif
            </span>
            <span>{{ $label }} @if ($done) <span class="ui-sr-only">(done)</span> @endif</span>
        </li>
        @unless ($loop->last)
            <li @class(['ui-step-line', 'is-done' => $done]) role="presentation"></li>
        @endunless
    @endforeach
</ol>
`,
};
