import { btnHtml } from "./button";
import { svg } from "./icons";
import type { UiComponent } from "./types";

const alertHtml = (color: string, icon: string, text: string) =>
  `  <div class="ui-alert${color === "info" ? "" : ` ui-alert-${color}`}" role="${color === "danger" ? "alert" : "status"}">\n    ${svg(icon)}\n    <div class="ui-alert-body">${text}</div>\n  </div>`;

export const FLASH: UiComponent = {
  id: "flash",
  name: "Flash messages",
  group: "feedback",
  tag: "x-pt.flash",
  lede: "Laravel's session messages in one line, shown once.",
  uses: ["alert"],
  examples: [
    {
      id: "basic",
      title: "After saving",
      text: "It shows success, error, warning and info messages from the session. The page layout already has it. In your controller: <code>return redirect()->route('orders.index')->with('success', 'Order #1042 is saved.');</code>",
      column: true,
      blade: `<x-pt.flash success="Order #1042 is saved." warning="Only 2 left in stock." />`,
      html: `<div class="d-grid gap-2">\n${alertHtml("success", "circle-check", "Order #1042 is saved.")}\n${alertHtml("warning", "triangle-alert", "Only 2 left in stock.")}\n</div>`,
    },
    {
      id: "errors",
      title: "When the form has errors",
      text: "With validation errors, it adds one line at the top, and each field shows its own error.",
      column: true,
      blade: `<x-pt.flash />`,
      html: `<div class="d-grid gap-2">\n${alertHtml("danger", "circle-alert", "Please fix the 2 errors below.")}\n</div>`,
    },
  ],
  options: [
    ["success, error, warning, info", "from the session", "Show this text instead of the session message."],
    ["summary", "true", 'Adds "Please fix the errors below" when validation fails.'],
  ],
  a11y: ['<b>Errors.</b> They use <code>role="alert"</code>, so screen readers read them straight away.'],
  source: `{{-- All flash messages from the session, and a validation summary: <x-pt.flash />. Docs: /components/flash --}}
@props(['success' => null, 'error' => null, 'warning' => null, 'info' => null, 'summary' => true])

@php
    $messages = array_filter([
        'success' => $success ?? session('success'),
        'danger' => $error ?? session('error'),
        'warning' => $warning ?? session('warning'),
        'info' => $info ?? session('info'),
    ]);
    $count = $summary ? $errors->count() : 0;
@endphp

@if ($messages || $count)
    <div {{ $attributes->class(['ui-stack']) }}>
        @foreach ($messages as $color => $text)
            <x-pt.alert :color="$color">{{ $text }}</x-pt.alert>
        @endforeach
        @if ($count)
            <x-pt.alert color="danger">{{ $count === 1 ? 'Please fix the error below.' : 'Please fix the ' . $count . ' errors below.' }}</x-pt.alert>
        @endif
    </div>
@endif
`,
};

const toastHtml = (color: string | null, icon: string, text: string) =>
  `<div class="ui-toast${color ? ` ui-toast-${color}` : ""}" role="status" aria-live="polite" aria-atomic="true">\n    ${svg(icon)}\n    <div class="ui-toast-body">${text}</div>\n    ${btnHtml({ label: "Close", icon: "x", iconOnly: true, variant: "ghost", size: "sm" })}\n  </div>`;

export const TOAST: UiComponent = {
  id: "toast",
  name: "Toast",
  group: "feedback",
  tag: "x-pt.toast",
  lede: "A short message in the corner that goes away by itself.",
  uses: ["icon", "button"],
  icons: ["circle-check", "circle-alert", "triangle-alert", "info", "bell", "x"],
  examples: [
    {
      id: "basic",
      title: "Colours",
      text: "For quick confirmations, like Saved or Copied. On a page it sits in the bottom-right corner and hides after 5 seconds. Here they're drawn in place.",
      column: true,
      blade: `<x-pt.toast color="success">Order #1042 is saved.</x-pt.toast>\n<x-pt.toast>Link copied.</x-pt.toast>`,
      html: `<div class="ui-toasts">\n  ${toastHtml("success", "circle-check", "Order #1042 is saved.")}\n</div>`,
      preview: `<div class="d-grid gap-2">\n  ${toastHtml("success", "circle-check", "Order #1042 is saved.")}\n  ${toastHtml(null, "bell", "Link copied.")}\n</div>`,
    },
    {
      id: "session",
      title: "From a flash message",
      text: '<code>session="success"</code> shows the session\'s message, and nothing when there isn\'t one.',
      column: true,
      blade: `<x-pt.toast color="success" session="success" />`,
      html: `<div class="ui-toasts">\n  ${toastHtml("success", "circle-check", "Your changes are saved.")}\n</div>`,
      preview: toastHtml("success", "circle-check", "Your changes are saved."),
    },
  ],
  options: [
    ["color", "none", "<code>success</code>, <code>danger</code>, <code>warning</code> or <code>info</code>. It sets the icon and its colour."],
    ["icon", "by colour", "Any icon name."],
    ["session", "none", 'Shows this flash message, like <code>session="success"</code>.'],
    ["autohide", "true", "Hides it after 5 seconds."],
    ["fixed", "true", "Puts it in the bottom-right corner of the screen."],
  ],
  a11y: ['<b>Polite.</b> It has <code>role="status"</code> and <code>aria-live="polite"</code>, so screen readers read it when they\'re free.', "<b>Close button.</b> It can be closed before it hides."],
  source: `{{-- Toast: a small message that hides itself. <x-pt.toast color="success">Saved.</x-pt.toast>. Docs: /components/toast --}}
@props(['color' => null, 'icon' => null, 'session' => null, 'autohide' => true, 'fixed' => true])

@php
    $text = $slot->isEmpty() && $session ? session($session) : $slot;
    $icons = ['success' => 'circle-check', 'danger' => 'circle-alert', 'warning' => 'triangle-alert', 'info' => 'info'];
    $iconName = $icon ?? ($icons[$color] ?? 'bell');
    $id = $attributes->get('id', 'toast-' . \\Illuminate\\Support\\Str::random(6));
@endphp

@if ($session === null || $text)
    @if ($fixed) <div class="ui-toasts"> @endif
    <div id="{{ $id }}" role="status" aria-live="polite" aria-atomic="true" {{ $attributes->except('id')->class(['ui-toast', 'ui-toast-' . $color => $color]) }}>
        <x-pt.icon :name="$iconName" />
        <div class="ui-toast-body">{{ $text }}</div>
        <x-pt.button variant="ghost" size="sm" icon="x" label="Close" onclick="this.closest('.ui-toast').remove()" />
    </div>
    @if ($fixed) </div> @endif
    @if ($autohide)
        <script>
            setTimeout(() => {
                const t = document.getElementById(@json($id));
                if (t) { t.classList.add('is-hiding'); setTimeout(() => t.remove(), 400); }
            }, 5000);
        </script>
    @endif
@endif
`,
};

const bars = (widths: number[]) => widths.map((w) => `    <span class="ui-skeleton" style="width: ${w}%"></span>`).join("\n");

export const SKELETON: UiComponent = {
  id: "skeleton",
  name: "Loading placeholder",
  group: "feedback",
  tag: "x-pt.skeleton",
  lede: "Grey shapes in place of content while it loads.",
  examples: [
    {
      id: "basic",
      title: "Lines, with an avatar",
      text: "<code>lines</code> sets how many bars, and <code>avatar</code> adds a circle. The page doesn't jump when the content arrives. The bars pulse gently, or stay still when the device asks for less motion.",
      blade: `<x-pt.card style="max-width: 26rem">\n    <x-pt.skeleton :lines="3" avatar />\n</x-pt.card>`,
      html: `<div class="ui-card" style="max-width: 26rem">\n  <div class="d-flex gap-3" role="status">\n    <span class="visually-hidden">Loading…</span>\n    <span class="ui-skeleton ui-skeleton-circle flex-shrink-0" aria-hidden="true"></span>\n    <div class="d-grid gap-2 flex-grow-1" aria-hidden="true">\n${bars([100, 92, 76])}\n    </div>\n  </div>\n</div>`,
    },
  ],
  options: [
    ["lines", "3", "How many bars."],
    ["avatar", "false", "Adds a circle before the bars."],
    ["label", "Loading…", "What's loading, for screen readers."],
  ],
  a11y: ['<b>Status.</b> It has <code>role="status"</code> and hidden text. The bars themselves are hidden from screen readers.'],
  source: `{{-- Loading placeholder bars: <x-pt.skeleton :lines="3" />. Docs: /components/skeleton --}}
@props(['lines' => 3, 'avatar' => false, 'label' => 'Loading…'])

@php $widths = [100, 92, 76, 88, 60, 84]; @endphp

<div role="status" {{ $attributes->class(['ui-row-lg']) }}>
    <span class="ui-sr-only">{{ $label }}</span>
    @if ($avatar)
        <span class="ui-skeleton ui-skeleton-circle ui-fixed" aria-hidden="true"></span>
    @endif
    <div class="ui-stack ui-grow" aria-hidden="true">
        @for ($i = 0; $i < $lines; $i++)
            <span class="ui-skeleton" style="width: {{ $widths[$i % count($widths)] }}%"></span>
        @endfor
    </div>
</div>
`,
};
