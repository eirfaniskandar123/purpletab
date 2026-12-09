import { btnHtml } from "./button";
import { ARIA, ERROR, FIELD_END, FIELD_PHP, HELP, fieldHtml, stack } from "./forms";
import { svg } from "./icons";
import type { UiComponent } from "./types";

export const FILE: UiComponent = {
  id: "file",
  name: "File upload",
  group: "forms",
  tag: "x-pt.file",
  lede: "A file picker that can show the chosen image before the form is sent.",
  examples: [
    {
      id: "basic",
      title: "Image with a preview",
      text: "<code>accept</code> limits what can be picked, and <code>preview</code> shows the image as soon as it's chosen. Add <code>enctype=\"multipart/form-data\"</code> to the form.",
      column: true,
      blade: `<x-pt.file name="photo" label="Product photo" accept="image/*" preview help="JPG or PNG, up to 2 MB." />`,
      html: stack(
        fieldHtml({ id: "photo", label: "Product photo", help: "JPG or PNG, up to 2 MB.", control: (aria) => `<input type="file" id="photo" name="photo" accept="image/*" class="ui-input"${aria}>` }),
      ),
    },
    {
      id: "error",
      title: "With an error",
      text: "Errors show by themselves, like a file that's too big.",
      column: true,
      blade: `<x-pt.file name="invoice" label="Invoice" accept=".pdf" error="The invoice must be a PDF." />`,
      html: stack(fieldHtml({ id: "invoice", label: "Invoice", error: "The invoice must be a PDF.", control: (aria) => `<input type="file" id="invoice" name="invoice" accept=".pdf" class="ui-input is-invalid"${aria}>` })),
    },
  ],
  options: [
    ["name", "required", "The field name."],
    ["label", "none", "Text above the picker."],
    ["accept", "none", "Which files can be picked, like <code>image/*</code> or <code>.pdf</code>."],
    ["preview", "false", "Shows the chosen image under the picker."],
    ["current", "none", "The address of an image to show before anything is picked, on edit forms."],
    HELP,
    ERROR,
  ],
  a11y: ["<b>Native.</b> It's a real file input, so it works with the keyboard and the phone's own picker.", "<b>Preview.</b> The image has empty alt text, because it repeats what was just picked."],
  source: `{{-- File picker, with an optional image preview. The form needs enctype="multipart/form-data". Docs: /components/file --}}
@props(['name', 'label' => null, 'preview' => false, 'current' => null, 'help' => null, 'error' => null])

${FIELD_PHP}

<div class="ui-field">
    @if ($label)
        <label for="{{ $id }}" class="ui-label">{{ $label }}</label>
    @endif
    <input type="file" id="{{ $id }}" name="{{ $name }}"
        @if ($preview)
            onchange="const f = this.files[0], img = document.getElementById({{ \\Illuminate\\Support\\Js::from($id . '-preview') }}); if (f) { img.src = window.URL.createObjectURL(f); img.hidden = false; }"
        @endif
        ${ARIA}
        {{ $attributes->except('id')->class(['ui-input', 'is-invalid' => $message]) }}>
${FIELD_END}
    @if ($preview)
        <img id="{{ $id }}-preview" src="{{ $current }}" alt="" class="ui-file-preview" @if (! $current) hidden @endif>
    @endif
</div>
`,
};

export const RANGE: UiComponent = {
  id: "range",
  name: "Range slider",
  group: "forms",
  tag: "x-pt.range",
  lede: "A slider for a number, with the value shown as it moves.",
  examples: [
    {
      id: "basic",
      title: "With the value",
      text: "<code>min</code>, <code>max</code> and <code>step</code> set the range. The slider takes your brand colour.",
      column: true,
      blade: `<x-pt.range name="discount" label="Discount (%)" min="0" max="50" step="5" value="15" />`,
      html: stack(
        `<div class="ui-field">\n  <label for="discount" class="ui-label d-flex justify-content-between">Discount (%) <output id="discount-value" for="discount">15</output></label>\n  <input type="range" id="discount" name="discount" min="0" max="50" step="5" value="15" class="ui-range"\n    oninput="document.getElementById('discount-value').value = this.value">\n</div>`,
      ),
    },
  ],
  options: [
    ["name", "required", "The field name."],
    ["label", "none", "Text above the slider, with the value on the right."],
    ["min", "0", "The smallest value."],
    ["max", "100", "The largest value."],
    ["step", "1", "How much one move changes it."],
    ["value", "min", "The starting value."],
    HELP,
  ],
  a11y: ["<b>Keyboard.</b> Arrow keys move it one step, and Page Up and Page Down move it further.", "<b>Value.</b> It's in an <code>&lt;output&gt;</code> tied to the slider."],
  source: `{{-- Slider with its value shown: <x-pt.range name="discount" label="Discount" />. Docs: /components/range --}}
@props(['name', 'label' => null, 'min' => 0, 'max' => 100, 'step' => 1, 'value' => null, 'help' => null])

@php
    $key = rtrim(str_replace(['[]', '[', ']'], ['', '.', ''], $name), '.');
    $id = $attributes->get('id', str_replace('.', '_', $key));
    $current = old($key, $value ?? $min);
@endphp

<div class="ui-field">
    @if ($label)
        <label for="{{ $id }}" class="ui-label ui-spread">
            {{ $label }} <output id="{{ $id }}-value" for="{{ $id }}">{{ $current }}</output>
        </label>
    @endif
    <input type="range" id="{{ $id }}" name="{{ $name }}" min="{{ $min }}" max="{{ $max }}" step="{{ $step }}" value="{{ $current }}"
        @if ($label) oninput="document.getElementById({{ \\Illuminate\\Support\\Js::from($id . '-value') }}).value = this.value" @endif
        {{ $attributes->except('id')->class(['ui-range']) }}>
    @if ($help)
        <p class="ui-help">{{ $help }}</p>
    @endif
</div>
`,
};

export const SEARCH: UiComponent = {
  id: "search",
  name: "Search box",
  group: "forms",
  tag: "x-pt.search",
  lede: "A search field and button for list pages.",
  uses: ["button", "icon"],
  icons: ["magnifying-glass"],
  examples: [
    {
      id: "basic",
      title: "Above a list",
      text: "It sends <code>?q=</code> to the same page, and your controller reads <code>$request->q</code>. Other filters in the address, like <code>?status=paid</code>, stay. The page number goes back to 1.",
      column: true,
      blade: `<x-pt.search placeholder="Search orders" />`,
      html: `<form method="GET" action="/orders" role="search" class="ui-search">\n  <label for="q" class="visually-hidden">Search orders</label>\n  <div class="ui-search-field">\n    ${svg("magnifying-glass")}\n    <input type="search" id="q" name="q" value="" placeholder="Search orders" class="ui-input">\n  </div>\n  ${btnHtml({ label: "Search", variant: "outline", color: "secondary", type: "submit" })}\n</form>`,
    },
  ],
  options: [
    ["name", "q", "The query name, read with <code>$request->q</code> in your controller."],
    ["placeholder", "Search", "Grey text in the empty field. It's also the label for screen readers."],
    ["action", "this page", "Where to send the search."],
  ],
  a11y: ['<b>Search form.</b> The form has <code>role="search"</code>, and the field has a hidden label.'],
  source: `{{-- Search box that sends ?q= to the same page and keeps other filters. Docs: /components/search --}}
@props(['name' => 'q', 'placeholder' => 'Search', 'action' => null])

<form method="GET" action="{{ $action ?? url()->current() }}" role="search" {{ $attributes->class(['ui-search']) }}>
    {{-- Keep the other filters in the address (but not the page number). --}}
    @foreach (request()->except([$name, 'page']) as $key => $val)
        @if (is_scalar($val))
            <input type="hidden" name="{{ $key }}" value="{{ $val }}">
        @endif
    @endforeach
    <label for="{{ $name }}" class="ui-sr-only">{{ $placeholder }}</label>
    <div class="ui-search-field">
        <x-pt.icon name="magnifying-glass" />
        <input type="search" id="{{ $name }}" name="{{ $name }}" value="{{ request($name) }}" placeholder="{{ $placeholder }}" class="ui-input">
    </div>
    <x-pt.button type="submit" variant="outline" color="secondary">Search</x-pt.button>
</form>
`,
};
