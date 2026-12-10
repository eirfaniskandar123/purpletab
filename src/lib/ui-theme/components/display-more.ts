import { btnHtml } from "./button";
import { svg } from "./icons";
import { TABLE_MOBILE } from "./table-mobile";
import type { UiComponent } from "./types";

const ORDERS: [string, string, string, string, string][] = [
  ["#1042", "Aisyah Rahman", "Paid", "success", "RM 248.00"],
  ["#1041", "Daniel Tan", "Pending", "secondary", "RM 96.50"],
  ["#1040", "Priya Nair", "Refunded", "warning", "RM 120.00"],
];

export const TABLE: UiComponent = {
  id: "table",
  name: "Table",
  group: "display",
  tag: "x-pt.table",
  lede: "A table that stays readable on phones, with sort links and an empty message.",
  uses: ["icon"],
  icons: ["arrow-up", "arrow-down", "caret-up-down"],
  examples: [
    {
      id: "basic",
      title: "Sort links and row actions",
      text: "Give it the column names, then loop over your rows. A column with a key becomes a sort link: <code>['total' =&gt; 'Total']</code> adds <code>?sort=total&amp;direction=asc</code>.",
      blade: `<x-pt.table :headers="['Order', 'Customer', 'Status', 'total' => 'Total', '']" hover>\n    @foreach ($orders as $order)\n        <tr>\n            <td>#{{ $order->number }}</td>\n            <td>{{ $order->customer }}</td>\n            <td><x-pt.badge :color="$order->statusColor">{{ $order->status }}</x-pt.badge></td>\n            <td>RM {{ $order->total }}</td>\n            <td class="text-end"><x-pt.button variant="ghost" size="sm" icon="pencil" label="Edit order {{ $order->number }}" class="ui-tooltip-left" /></td>\n        </tr>\n    @endforeach\n</x-pt.table>`,
      html: `<div class="ui-table-wrap">\n  <table class="ui-table ui-table-hover">\n    <thead>\n      <tr>\n        <th scope="col">Order</th>\n        <th scope="col">Customer</th>\n        <th scope="col">Status</th>\n        <th scope="col" aria-sort="descending"><a href="?sort=total&amp;direction=asc" class="ui-table-sort">Total ${svg("arrow-down")}</a></th>\n        <th scope="col"><span class="visually-hidden">Actions</span></th>\n      </tr>\n    </thead>\n    <tbody>\n${ORDERS.map(
        ([n, c, s, col, t]) =>
          `      <tr>\n        <td>${n}</td>\n        <td>${c}</td>\n        <td><span class="ui-badge ui-badge-${col}">${s}</span></td>\n        <td>${t}</td>\n        <td class="text-end">${btnHtml({ label: `Edit order ${n}`, icon: "pencil", iconOnly: true, variant: "ghost", size: "sm", tip: "left" })}</td>\n      </tr>`,
      ).join("\n")}\n    </tbody>\n  </table>\n</div>`,
    },
    {
      id: "empty",
      title: "No rows yet",
      text: "With <code>empty</code>, a table with no rows says so, instead of showing only its headings.",
      blade: `<x-pt.table :headers="['Order', 'Customer', 'Total']" empty="No orders yet. They'll show here when customers buy." />`,
      html: `<div class="ui-table-wrap">\n  <table class="ui-table">\n    <thead>\n      <tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Total</th></tr>\n    </thead>\n    <tbody>\n      <tr><td colspan="3" class="ui-table-empty">No orders yet. They'll show here when customers buy.</td></tr>\n    </tbody>\n  </table>\n</div>`,
    },
    ...TABLE_MOBILE,
  ],
  options: [
    ["headers", "[]", "The column names. A column with a key is a sort link: <code>['Order', 'total' => 'Total']</code>."],
    ["empty", "none", "The message when there are no rows."],
    ["hover", "false", "Highlights the row under the pointer."],
    ["striped", "false", "Shades every other row."],
    ["mobile", "none", "What it does on phones. <code>cards</code> makes each row a card, <code>scroll</code> keeps the first column in place, and <code>columns</code> folds columns away by priority. Without it, the table scrolls sideways."],
    ["priority", "[]", "With <code>mobile=\"columns\"</code>, which columns fold away: <code>['Date' => 2, 'Payment' => 3]</code>. 3 folds first."],
    ["compact", "false", "Makes the rows shorter."],
    ["height", "none", "A height like <code>20rem</code>. The table scrolls inside it, and the header stays in view."],
  ],
  a11y: [
    '<b>Headings.</b> They use <code>&lt;th scope="col"&gt;</code>, and the sorted column has <code>aria-sort</code>.',
    "<b>Action columns.</b> Give them a hidden heading, like Actions.",
    "<b>Cards.</b> ui.js keeps the table's roles, so screen readers still read it as a table.",
    "<b>Fewer columns.</b> The button says what it shows, like Show more: #1042, and whether it's open.",
  ],
  source: `{{-- Table that stays readable on phones (mobile="cards|scroll|columns"). Columns with a key are sort links. Docs: /components/table --}}
@props(['headers' => [], 'empty' => null, 'hover' => false, 'striped' => false, 'compact' => false, 'mobile' => null, 'height' => null, 'priority' => []])

@if ($mobile)
<div data-ui-mobile="{{ $mobile }}">
@endif
<div class="ui-table-wrap" @if ($height) style="max-height: {{ $height }}" @endif>
    <table {{ $attributes->class(['ui-table', 'ui-table-hover' => $hover, 'ui-table-striped' => $striped, 'ui-table-compact' => $compact, 'ui-table-sticky' => $height]) }}>
        @if ($headers)
            <thead>
                <tr>
                    @foreach ($headers as $key => $header)
                        @if (is_string($key))
                            @php
                                $sorted = request('sort') === $key;
                                $asc = request('direction') === 'asc';
                            @endphp
                            <th scope="col" @if ($sorted) aria-sort="{{ $asc ? 'ascending' : 'descending' }}" @endif @isset($priority[$header]) data-priority="{{ $priority[$header] }}" @endisset>
                                <a href="{{ request()->fullUrlWithQuery(['sort' => $key, 'direction' => $sorted && $asc ? 'desc' : 'asc', 'page' => null]) }}" class="ui-table-sort">
                                    {{ $header }}
                                    <x-pt.icon :name="$sorted ? ($asc ? 'arrow-up' : 'arrow-down') : 'caret-up-down'" />
                                </a>
                            </th>
                        @elseif ($header === '')
                            <th scope="col"><span class="ui-sr-only">Actions</span></th>
                        @else
                            <th scope="col" @isset($priority[$header]) data-priority="{{ $priority[$header] }}" @endisset>{{ $header }}</th>
                        @endif
                    @endforeach
                </tr>
            </thead>
        @endif
        <tbody>
            @if (trim($slot) === '' && $empty)
                <tr><td colspan="{{ max(1, count($headers)) }}" class="ui-table-empty">{{ $empty }}</td></tr>
            @else
                {{ $slot }}
            @endif
        </tbody>
    </table>
</div>
@if ($mobile)
</div>
@endif
`,
};

export const STAT: UiComponent = {
  id: "stat",
  name: "Stat card",
  group: "display",
  tag: "x-pt.stat",
  lede: "A number for a dashboard, with its change and an optional trend line.",
  uses: ["icon", "sparkline"],
  icons: ["trend-up", "trend-down"],
  examples: [
    {
      id: "row",
      title: "A row of stats",
      text: "A <code>change</code> that starts with a minus turns red. Anything else is green.",
      blade: `<div class="row g-3">\n    <div class="col-sm-4"><x-pt.stat label="Sales today" value="RM 4,812" change="+12%" hint="vs yesterday" /></div>\n    <div class="col-sm-4"><x-pt.stat label="Orders" value="38" change="+4" /></div>\n    <div class="col-sm-4"><x-pt.stat label="Refunds" value="2" change="-1" /></div>\n</div>`,
      html: `<div class="row g-3">\n${[
        ["Sales today", "RM 4,812", "+12%", "vs yesterday"],
        ["Orders", "38", "+4", ""],
        ["Refunds", "2", "-1", ""],
      ]
        .map(([l, v, ch, hint]) => {
          const down = ch.startsWith("-");
          return `  <div class="col-sm-4">\n    <div class="ui-card h-100">\n      <p class="ui-stat-label">${l}</p>\n      <p class="ui-stat-value">${v}</p>\n      <p class="ui-help mb-0"><span class="ui-stat-change${down ? " ui-stat-down" : ""}">${svg(down ? "trend-down" : "trend-up")}${ch}</span>${hint ? ` ${hint}` : ""}</p>\n    </div>\n  </div>`;
        })
        .join("\n")}\n</div>`,
    },
  ],
  options: [
    ["label", "required", "What the number is."],
    ["value", "required", "The number, already formatted."],
    ["change", "none", "The change since last time, like <code>+12%</code>. A minus makes it red."],
    ["hint", "none", "Small text after the change, like vs last month."],
    ["href", "none", "Makes the card a link, like to the full report."],
    ["trend", "none", 'Numbers for a <a href="/components/sparkline">sparkline</a> across the bottom, oldest first. Needs ui.js 2.2 or later.'],
  ],
  a11y: ["<b>Not only colour.</b> The change has an arrow as well as a colour, so it's clear without colour."],
  source: `{{-- A dashboard number: <x-pt.stat label="Sales" value="RM 4,812" change="+12%" />. Docs: /components/stat --}}
@props(['label', 'value', 'change' => null, 'hint' => null, 'href' => null, 'trend' => null])

@php
    $down = $change !== null && str_starts_with(trim((string) $change), '-');
    $tag = $href ? 'a' : 'div';
@endphp

<{{ $tag }} @if ($href) href="{{ $href }}" @endif {{ $attributes->class(['ui-card ui-fill', 'ui-card-link' => $href]) }}>
    <p class="ui-stat-label">{{ $label }}</p>
    <p class="ui-stat-value">{{ $value }}</p>
    @if ($change !== null || $hint)
        <p class="ui-help">
            @if ($change !== null)
                <span @class(['ui-stat-change', 'ui-stat-down' => $down])><x-pt.icon :name="$down ? 'trend-down' : 'trend-up'" />{{ $change }}</span>
            @endif
            {{ $hint }}
        </p>
    @endif
    @if ($trend)
        <x-pt.sparkline :values="$trend" wide />
    @endif
</{{ $tag }}>
`,
};

export const AVATAR: UiComponent = {
  id: "avatar",
  name: "Avatar",
  group: "display",
  tag: "x-pt.avatar",
  lede: "A person's picture in a circle, or their initials when there's no picture.",
  examples: [
    {
      id: "basic",
      title: "Initials, colours and sizes",
      text: "Without <code>src</code> it shows the initials, in any colour. The sizes are <code>sm</code> and <code>lg</code>.",
      blade: `<x-pt.avatar name="Aisyah Rahman" size="sm" />\n<x-pt.avatar name="Daniel Tan" color="success" />\n<x-pt.avatar name="Priya Nair" color="warning" size="lg" />`,
      html: `<div class="d-flex align-items-center gap-2">\n  <span class="ui-avatar ui-avatar-sm" role="img" aria-label="Aisyah Rahman">AR</span>\n  <span class="ui-avatar ui-avatar-success" role="img" aria-label="Daniel Tan">DT</span>\n  <span class="ui-avatar ui-avatar-warning ui-avatar-lg" role="img" aria-label="Priya Nair">PN</span>\n</div>`,
    },
    {
      id: "group",
      title: "A group",
      text: "Overlapping avatars, for a team or the people on an order.",
      blade: `<div class="ui-avatar-group">\n    <x-pt.avatar name="Aisyah Rahman" />\n    <x-pt.avatar name="Daniel Tan" color="success" />\n    <x-pt.avatar name="Priya Nair" color="info" />\n</div>`,
      html: `<div class="ui-avatar-group">\n  <span class="ui-avatar" role="img" aria-label="Aisyah Rahman">AR</span>\n  <span class="ui-avatar ui-avatar-success" role="img" aria-label="Daniel Tan">DT</span>\n  <span class="ui-avatar ui-avatar-info" role="img" aria-label="Priya Nair">PN</span>\n</div>`,
    },
  ],
  options: [
    ["name", "required", "The person's name. It gives the initials and the picture's alt text."],
    ["src", "none", "The picture's address."],
    ["size", "normal", "<code>sm</code> or <code>lg</code>."],
    ["color", "primary", "The background colour behind the initials."],
  ],
  a11y: ['<b>Name.</b> Initials have <code>role="img"</code> with the full name as their label. A picture has the name as its alt text.'],
  source: `{{-- Round picture, or initials: <x-pt.avatar name="Aisyah Rahman" />. Docs: /components/avatar --}}
@props(['name', 'src' => null, 'size' => null, 'color' => 'primary'])

@php
    $words = preg_split('/\\s+/', trim($name));
    $initials = mb_strtoupper(mb_substr($words[0] ?? '', 0, 1) . (count($words) > 1 ? mb_substr(end($words), 0, 1) : ''));
    $classes = ['ui-avatar', 'ui-avatar-' . $size => $size, 'ui-avatar-' . $color => $color !== 'primary'];
@endphp

@if ($src)
    <img src="{{ $src }}" alt="{{ $name }}" {{ $attributes->class($classes) }}>
@else
    <span role="img" aria-label="{{ $name }}" {{ $attributes->class($classes) }}>{{ $initials }}</span>
@endif
`,
};

export const DETAILS: UiComponent = {
  id: "details",
  name: "Details list",
  group: "display",
  tag: "x-pt.details",
  lede: "Labels and values side by side, for pages like an order's details.",
  examples: [
    {
      id: "basic",
      title: "In a card",
      text: "Labels sit above values on phones, and beside them from the <code>sm</code> width up. An empty value shows a dash.",
      blade: `<x-pt.card title="Order #1042" style="max-width: 32rem">\n    <x-pt.details :items="[\n        'Customer' => 'Aisyah Rahman',\n        'Email' => 'aisyah@example.com',\n        'Delivery' => 'Pos Laju, ships tomorrow',\n        'Notes' => null,\n    ]" />\n</x-pt.card>`,
      html: `<div class="ui-card" style="max-width: 32rem">\n  <h3 class="ui-card-title">Order #1042</h3>\n  <dl class="ui-details">\n${[
        ["Customer", "Aisyah Rahman"],
        ["Email", "aisyah@example.com"],
        ["Delivery", "Pos Laju, ships tomorrow"],
        ["Notes", "—"],
      ]
        .map(([k, v]) => `    <div class="ui-details-row"><dt>${k}</dt><dd>${v}</dd></div>`)
        .join("\n")}\n  </dl>\n</div>`,
    },
  ],
  options: [["items", "[]", "<code>label => value</code>. For a badge or a link as a value, write the rows yourself in the slot."]],
  a11y: ["<b>Description list.</b> It's a real <code>&lt;dl&gt;</code>, so screen readers read each label with its value."],
  source: `{{-- Labels and values: <x-pt.details :items="['Customer' => $order->name]" />. Docs: /components/details --}}
@props(['items' => []])

<dl {{ $attributes->class(['ui-details']) }}>
    @foreach ($items as $label => $value)
        <div class="ui-details-row">
            <dt>{{ $label }}</dt>
            <dd>{{ filled($value) ? $value : '—' }}</dd>
        </div>
    @endforeach
    {{ $slot }}
</dl>
`,
};

export const LIST_GROUP: UiComponent = {
  id: "list-group",
  name: "List group",
  group: "display",
  tag: "x-pt.list-group",
  lede: "A list in a box, for settings menus or short lists.",
  examples: [
    {
      id: "links",
      title: "Links",
      text: "Give it items as <code>text => link</code>. <code>active</code> marks the current one.",
      blade: `<x-pt.list-group active="Profile" style="max-width: 20rem" :items="[\n    'Profile' => '/settings/profile',\n    'Password' => '/settings/password',\n    'Notifications' => '/settings/notifications',\n]" />`,
      html: `<div class="ui-list" style="max-width: 20rem">\n  <a href="/settings/profile" class="ui-list-item" aria-current="true">Profile</a>\n  <a href="/settings/password" class="ui-list-item">Password</a>\n  <a href="/settings/notifications" class="ui-list-item">Notifications</a>\n</div>`,
    },
    {
      id: "custom",
      title: "Your own lines",
      text: "Write lines with <code>ui-list-item</code> for anything else, like an icon and a value on the right.",
      blade: `<x-pt.list-group style="max-width: 24rem">\n    <div class="ui-list-item"><x-pt.icon name="truck" /> Pos Laju <span class="ms-auto ui-text-muted">RM 8.00</span></div>\n    <div class="ui-list-item"><x-pt.icon name="package" /> J&amp;T <span class="ms-auto ui-text-muted">RM 6.50</span></div>\n</x-pt.list-group>`,
      html: `<div class="ui-list" style="max-width: 24rem">\n  <div class="ui-list-item">${svg("truck")} Pos Laju <span class="ms-auto ui-text-muted">RM 8.00</span></div>\n  <div class="ui-list-item">${svg("package")} J&amp;T <span class="ms-auto ui-text-muted">RM 6.50</span></div>\n</div>`,
    },
  ],
  options: [
    ["items", "[]", "<code>text => link</code>, or a plain list of text."],
    ["active", "none", "The text of the current item."],
    ["flush", "false", "Leaves out the outer border, for use inside a card."],
  ],
  a11y: ["<b>Current item.</b> Its link has <code>aria-current</code>."],
  source: `{{-- List in a box: <x-pt.list-group :items="['Profile' => '/profile']" />. Docs: /components/list-group --}}
@props(['items' => [], 'active' => null, 'flush' => false])

<div {{ $attributes->class(['ui-list', 'ui-list-flush' => $flush]) }}>
    @foreach ($items as $key => $value)
        @php
            [$text, $url] = is_string($key) ? [$key, $value] : [$value, null];
            $on = $active !== null && $active === $text;
        @endphp
        @if ($url)
            <a href="{{ $url }}" class="ui-list-item" @if ($on) aria-current="true" @endif>{{ $text }}</a>
        @else
            <div class="ui-list-item" @if ($on) aria-current="true" @endif>{{ $text }}</div>
        @endif
    @endforeach
    {{ $slot }}
</div>
`,
};

const accItem = (id: string, title: string, body: string, open: boolean) =>
  `  <div class="ui-accordion-item">\n    <h3 class="ui-accordion-heading">\n      <button type="button" class="ui-accordion-button" data-bs-toggle="collapse" data-bs-target="#${id}" aria-expanded="${open}" aria-controls="${id}">${title}${svg("caret-down")}</button>\n    </h3>\n    <div id="${id}" class="collapse${open ? " show" : ""}">\n      <div class="ui-accordion-body">${body}</div>\n    </div>\n  </div>`;

const FAQ: [string, string][] = [
  ["When will my order ship?", "Orders placed before 3 pm ship the same day. Later orders ship the next working day."],
  ["Can I change my address?", "Yes, until the order ships. Open the order and choose Change address."],
  ["How do refunds work?", "Refunds go back to the card you paid with, within 5 working days."],
];

export const ACCORDION: UiComponent = {
  id: "accordion",
  name: "Accordion",
  group: "display",
  tag: "x-pt.accordion",
  lede: "Sections that open and close, using Bootstrap's JavaScript.",
  uses: ["accordion-item"],
  examples: [
    {
      id: "basic",
      title: "FAQ",
      text: "Fill it with <code>x-pt.accordion-item</code>. Click a question to open it, and the arrow turns.",
      blade: `<x-pt.accordion>\n${FAQ.map(([q, a], i) => `    <x-pt.accordion-item title="${q}"${i === 0 ? " open" : ""}>${a}</x-pt.accordion-item>`).join("\n")}\n</x-pt.accordion>`,
      html: `<div class="ui-accordion">\n${FAQ.map(([q, a], i) => accItem(`faq-${i + 1}`, q, a, i === 0)).join("\n")}\n</div>`,
    },
  ],
  options: [["flush", "false", "Leaves out the outer border, for use inside a card."]],
  a11y: ["<b>Keyboard.</b> Each heading is a button with <code>aria-expanded</code> and <code>aria-controls</code>, so it works with the keyboard and screen readers."],
  source: `{{-- Sections that open and close. Fill it with x-pt.accordion-item. Docs: /components/accordion --}}
@props(['flush' => false])

<div {{ $attributes->class(['ui-accordion', 'ui-accordion-flush' => $flush]) }}>
    {{ $slot }}
</div>
`,
};

export const ACCORDION_ITEM: UiComponent = {
  id: "accordion-item",
  name: "Accordion item",
  group: "display",
  tag: "x-pt.accordion-item",
  lede: "One section of an accordion, holding anything, even a form.",
  uses: ["icon"],
  icons: ["caret-down"],
  examples: [
    {
      id: "form",
      title: "With a form inside",
      text: "<code>open</code> shows it open at the start.",
      blade: `<x-pt.accordion>\n    <x-pt.accordion-item title="Delivery address" open>\n        <x-pt.input name="address" label="Address" value="12 Jalan Bunga" />\n    </x-pt.accordion-item>\n    <x-pt.accordion-item title="Payment">Card ending 4242</x-pt.accordion-item>\n</x-pt.accordion>`,
      html: `<div class="ui-accordion">\n${accItem("acc-address", "Delivery address", '\n        <div class="ui-field">\n          <label for="address" class="ui-label">Address</label>\n          <input type="text" id="address" name="address" value="12 Jalan Bunga" class="ui-input">\n        </div>\n      ', true)}\n${accItem("acc-payment", "Payment", "Card ending 4242", false)}\n</div>`,
    },
  ],
  options: [
    ["title", "required", "The heading you click."],
    ["open", "false", "Shows it open at the start."],
  ],
  a11y: ["<b>Heading.</b> It's an <code>&lt;h3&gt;</code>. Use <code>heading=\"h2\"</code> to fit your page."],
  source: `{{-- One section of x-pt.accordion: <x-pt.accordion-item title="…">…</x-pt.accordion-item>. Docs: /components/accordion-item --}}
@props(['title', 'open' => false, 'heading' => 'h3'])

@php $id = $attributes->get('id', 'acc-' . substr(md5($title), 0, 8)); @endphp

<div {{ $attributes->except('id')->class(['ui-accordion-item']) }}>
    <{{ $heading }} class="ui-accordion-heading">
        <button type="button" class="ui-accordion-button" data-bs-toggle="collapse" data-bs-target="#{{ $id }}"
            aria-expanded="{{ $open ? 'true' : 'false' }}" aria-controls="{{ $id }}">
            {{ $title }}
            <x-pt.icon name="caret-down" />
        </button>
    </{{ $heading }}>
    <div id="{{ $id }}" @class(['collapse', 'show' => $open])>
        <div class="ui-accordion-body">{{ $slot }}</div>
    </div>
</div>
`,
};

export const TIMELINE: UiComponent = {
  id: "timeline",
  name: "Timeline",
  group: "display",
  tag: "x-pt.timeline",
  lede: "Events in order, like an order's history or an activity log.",
  examples: [
    {
      id: "basic",
      title: "Order history",
      text: "Each item has a <code>title</code>, and can have a <code>time</code>, <code>text</code> and <code>color</code>.",
      blade: `<x-pt.timeline :items="[\n    ['title' => 'Delivered', 'time' => 'Today, 10:42', 'color' => 'success'],\n    ['title' => 'Out for delivery', 'time' => 'Today, 08:15', 'text' => 'With Pos Laju, tracking EP123456789MY'],\n    ['title' => 'Paid', 'time' => 'Yesterday, 21:03', 'color' => 'secondary'],\n]" />`,
      html: `<ol class="ui-timeline">\n${[
        ["Delivered", "Today, 10:42", "", "success"],
        ["Out for delivery", "Today, 08:15", "With Pos Laju, tracking EP123456789MY", "primary"],
        ["Paid", "Yesterday, 21:03", "", "secondary"],
      ]
        .map(
          ([t, time, text, c]) =>
            `  <li class="ui-timeline-item">\n    <span class="ui-timeline-dot${c === "primary" ? "" : ` ui-timeline-dot-${c}`}" aria-hidden="true"></span>\n    <div class="ui-timeline-head"><span class="ui-timeline-title">${t}</span><span class="ui-timeline-time">${time}</span></div>${text ? `\n    <p class="ui-timeline-text">${text}</p>` : ""}\n  </li>`,
        )
        .join("\n")}\n</ol>`,
    },
  ],
  options: [["items", "[]", "One array per event: <code>['title' => …, 'time' => …, 'text' => …, 'color' => …]</code>. Only <code>title</code> is needed."]],
  a11y: ["<b>Ordered list.</b> Screen readers say how many events there are."],
  source: `{{-- Events in order: <x-pt.timeline :items="$events" />. Docs: /components/timeline --}}
@props(['items' => []])

<ol {{ $attributes->class(['ui-timeline']) }}>
    @foreach ($items as $item)
        <li class="ui-timeline-item">
            <span @class(['ui-timeline-dot', 'ui-timeline-dot-' . ($item['color'] ?? 'primary') => ($item['color'] ?? 'primary') !== 'primary']) aria-hidden="true"></span>
            <div class="ui-timeline-head">
                <span class="ui-timeline-title">{{ $item['title'] }}</span>
                @isset($item['time'])
                    <span class="ui-timeline-time">{{ $item['time'] }}</span>
                @endisset
            </div>
            @isset($item['text'])
                <p class="ui-timeline-text">{{ $item['text'] }}</p>
            @endisset
        </li>
    @endforeach
</ol>
`,
};

export const EMPTY: UiComponent = {
  id: "empty",
  name: "Empty state",
  group: "display",
  tag: "x-pt.empty",
  lede: "What to show when a list is empty, with a button for the first step.",
  uses: ["icon"],
  examples: [
    {
      id: "basic",
      title: "No orders yet",
      text: "Give it a <code>title</code>, a sentence in the slot, and a button in the <code>action</code> slot.",
      blade: `<x-pt.empty title="No orders yet" icon="tray">\n    Orders show here when customers buy. Share your shop link to get the first one.\n    <x-slot:action>\n        <x-pt.button icon="copy">Copy shop link</x-pt.button>\n    </x-slot:action>\n</x-pt.empty>`,
      html: `<div class="ui-empty">\n  <div class="ui-empty-icon">${svg("tray")}</div>\n  <h3 class="ui-empty-title">No orders yet</h3>\n  <p class="ui-empty-text">Orders show here when customers buy. Share your shop link to get the first one.</p>\n  ${btnHtml({ label: "Copy shop link", icon: "copy" })}\n</div>`,
    },
  ],
  options: [
    ["title", "required", "A short heading."],
    ["icon", "tray", "Any icon name."],
    ["action (slot)", "none", "A button for the first step."],
  ],
  a11y: ["<b>Icon.</b> It's decorative. The title says what's going on."],
  source: `{{-- Nothing here yet: <x-pt.empty title="No orders yet">…</x-pt.empty>. Docs: /components/empty --}}
@props(['title', 'icon' => 'tray', 'action' => null])

<div {{ $attributes->class(['ui-empty']) }}>
    <div class="ui-empty-icon"><x-pt.icon :name="$icon" /></div>
    <h3 class="ui-empty-title">{{ $title }}</h3>
    @if ($slot->isNotEmpty())
        <p class="ui-empty-text">{{ $slot }}</p>
    @endif
    {{ $action }}
</div>
`,
  icons: ["tray"],
};
