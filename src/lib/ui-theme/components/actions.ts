import { btnHtml, roomForTooltips } from "./button";
import { svg } from "./icons";
import type { UiComponent } from "./types";

/** A modal drawn open in the page flow, for previews (the real one is fixed and hidden until opened). */
const openModal = (inner: string) =>
  `<div class="modal ui-modal position-static d-block" style="height: auto" tabindex="-1">\n  <div class="modal-dialog m-0" style="max-width: 28rem">\n${inner}\n  </div>\n</div>`;

const modalContent = (id: string, title: string, body: string, footer: string) =>
  `    <div class="modal-content">
      <div class="modal-header">
        <h2 class="ui-modal-title" id="${id}-title">${title}</h2>
        ${btnHtml({ label: "Close", icon: "x", iconOnly: true, variant: "ghost", size: "sm", attrs: 'data-bs-dismiss="modal"' }).replace('class="ui-btn', 'class="ms-auto ui-btn')}
      </div>
      <div class="modal-body">${body}</div>
      <div class="modal-footer">
        ${footer}
      </div>
    </div>`;

export const BUTTON_GROUP: UiComponent = {
  id: "button-group",
  name: "Button group",
  group: "actions",
  tag: "x-pt.button-group",
  lede: "Buttons joined into one bar, for choices that belong together.",
  uses: ["button"],
  examples: [
    {
      id: "basic",
      title: "Choose one",
      text: 'Mark the chosen button with <code>aria-pressed="true"</code>, so screen readers say it\'s pressed.',
      blade: `<x-pt.button-group label="Period">\n    <x-pt.button variant="outline" color="secondary" aria-pressed="true">Day</x-pt.button>\n    <x-pt.button variant="outline" color="secondary" aria-pressed="false">Week</x-pt.button>\n    <x-pt.button variant="outline" color="secondary" aria-pressed="false">Month</x-pt.button>\n</x-pt.button-group>`,
      html: `<div class="ui-btn-group" role="group" aria-label="Period">\n  ${btnHtml({ label: "Day", variant: "outline", color: "secondary", attrs: 'aria-pressed="true"' })}\n  ${btnHtml({ label: "Week", variant: "outline", color: "secondary", attrs: 'aria-pressed="false"' })}\n  ${btnHtml({ label: "Month", variant: "outline", color: "secondary", attrs: 'aria-pressed="false"' })}\n</div>`,
    },
    roomForTooltips({
      id: "toolbar",
      title: "Icon toolbar",
      text: "Icon-only buttons in a group, each with its own label.",
      blade: `<x-pt.button-group label="Order actions">\n    <x-pt.button variant="outline" color="secondary" size="sm" icon="pencil" label="Edit" />\n    <x-pt.button variant="outline" color="secondary" size="sm" icon="copy" label="Duplicate" />\n    <x-pt.button variant="outline" color="secondary" size="sm" icon="printer" label="Print" />\n</x-pt.button-group>`,
      html: `<div class="ui-btn-group" role="group" aria-label="Order actions">\n${[
        ["Edit", "pencil"],
        ["Duplicate", "copy"],
        ["Print", "printer"],
      ]
        .map(([l, i]) => `  ${btnHtml({ label: l, icon: i, iconOnly: true, variant: "outline", color: "secondary", size: "sm" })}`)
        .join("\n")}\n</div>`,
    }),
  ],
  options: [["label", "required", "What the group is for. Screen readers read it."]],
  a11y: ['<b>Group.</b> It has <code>role="group"</code> and a label.', "<b>Chosen button.</b> Use <code>aria-pressed</code> on buttons that stay chosen, so screen readers know which one is on."],
  source: `{{-- Buttons joined into one bar: <x-pt.button-group label="Period">…</x-pt.button-group>. Docs: /components/button-group --}}
@props(['label'])

<div role="group" aria-label="{{ $label }}" {{ $attributes->class(['ui-btn-group']) }}>
    {{ $slot }}
</div>
`,
};

const menuItems = (items: [string, string, boolean?][]) =>
  items.map(([t, i, danger]) => (t === "-" ? `    <li><hr class="dropdown-divider"></li>` : `    <li><a class="dropdown-item${danger ? " ui-menu-danger" : ""}" href="#">${svg(i)}${t}</a></li>`)).join("\n");

/** A text button with an arrow that turns while its menu is open (ui-btn-caret). */
const caretButton = (label: string, open: boolean) =>
  btnHtml({ label, variant: "outline", color: "secondary", size: "sm", icon: "caret-down", iconEnd: true, attrs: `data-bs-toggle="dropdown" aria-expanded="${open}"` }).replace('class="ui-btn ', 'class="ui-btn-caret ui-btn ');

export const DROPDOWN: UiComponent = {
  id: "dropdown",
  name: "Dropdown menu",
  group: "actions",
  tag: "x-pt.dropdown",
  lede: "A button that opens a small menu of actions, using Bootstrap's JavaScript.",
  uses: ["button", "dropdown-item"],
  icons: ["caret-down"],
  examples: [
    {
      id: "basic",
      title: "Row actions",
      text: "The preview draws the menu open. On a page it opens on click, the button's arrow turns, and the arrow keys move through the menu.",
      blade: `<x-pt.dropdown label="Actions" size="sm">\n    <x-pt.dropdown-item href="#" icon="pencil">Edit</x-pt.dropdown-item>\n    <x-pt.dropdown-item href="#" icon="copy">Duplicate</x-pt.dropdown-item>\n    <li><hr class="dropdown-divider"></li>\n    <x-pt.dropdown-item href="#" icon="trash" method="DELETE" danger>Delete</x-pt.dropdown-item>\n</x-pt.dropdown>`,
      html: `<div class="dropdown d-inline-block">\n  ${caretButton("Actions", false)}\n  <ul class="dropdown-menu ui-menu">\n${menuItems([["Edit", "pencil"], ["Duplicate", "copy"], ["-", ""], ["Delete", "trash", true]])}\n  </ul>\n</div>`,
      preview: `<div class="dropdown d-inline-block" style="padding-bottom: 11rem">\n  ${caretButton("Actions", true)}\n  <ul class="dropdown-menu ui-menu show" style="position: absolute; inset: 0 auto auto 0; transform: translateY(2.4rem)">\n${menuItems([["Edit", "pencil"], ["Duplicate", "copy"], ["-", ""], ["Delete", "trash", true]])}\n  </ul>\n</div>`,
    },
    roomForTooltips({
      id: "icon",
      title: "Icon button, menu on the right",
      text: '<code>icon-only</code> makes a small ⋯ button, and <code>align="end"</code> lines the menu up with its right edge.',
      blade: `<x-pt.dropdown label="More actions" icon="dots-three" icon-only variant="ghost" align="end">\n    <x-pt.dropdown-item href="#">Print</x-pt.dropdown-item>\n    <x-pt.dropdown-item href="#">Export as CSV</x-pt.dropdown-item>\n</x-pt.dropdown>`,
      html: `<div class="dropdown d-inline-block">\n  ${btnHtml({ label: "More actions", icon: "dots-three", iconOnly: true, variant: "ghost", attrs: 'data-bs-toggle="dropdown" aria-expanded="false"' })}\n  <ul class="dropdown-menu dropdown-menu-end ui-menu">\n    <li><a class="dropdown-item" href="#">Print</a></li>\n    <li><a class="dropdown-item" href="#">Export as CSV</a></li>\n  </ul>\n</div>`,
    }),
  ],
  options: [
    ["label", "required", "The button's text, or what screen readers say with <code>icon-only</code>."],
    ["variant", "outline", "Any button style."],
    ["color", "secondary", "Any button colour."],
    ["size", "normal", "<code>sm</code> or <code>lg</code>."],
    ["icon", "caret-down", "The button's icon. The arrow turns while the menu is open; any other icon stays still."],
    ["icon-only", "false", "Shows only the icon. The label shows as a tooltip, and screen readers read it."],
    ["align", "start", "<code>end</code> lines the menu up with the button's right edge."],
  ],
  a11y: ["<b>Keyboard.</b> Bootstrap's JavaScript sets <code>aria-expanded</code>, moves through the menu with the arrow keys and closes it with Escape.", "<b>Items.</b> Each one is a real link or button."],
  source: `{{-- Button with a menu (Bootstrap's JavaScript). Fill it with x-pt.dropdown-item. Docs: /components/dropdown --}}
@props(['label', 'variant' => 'outline', 'color' => 'secondary', 'size' => null, 'icon' => null, 'iconOnly' => false, 'align' => 'start'])

<div {{ $attributes->class(['dropdown', 'd-inline-block']) }}>
    @if ($iconOnly)
        <x-pt.button :variant="$variant" :color="$color" :size="$size" :icon="$icon ?? 'dots-three'" :label="$label"
            data-bs-toggle="dropdown" aria-expanded="false" />
    @else
        <x-pt.button :variant="$variant" :color="$color" :size="$size" :icon="$icon ?? 'caret-down'" icon-position="end"
            :class="($icon ?? 'caret-down') === 'caret-down' ? 'ui-btn-caret' : ''"
            data-bs-toggle="dropdown" aria-expanded="false">{{ $label }}</x-pt.button>
    @endif
    <ul @class(['dropdown-menu ui-menu', 'dropdown-menu-end' => $align === 'end'])>
        {{ $slot }}
    </ul>
</div>
`,
};

export const DROPDOWN_ITEM: UiComponent = {
  id: "dropdown-item",
  // Its example sits in a dropdown, which draws this arrow.
  icons: ["caret-down"],
  name: "Dropdown item",
  group: "actions",
  tag: "x-pt.dropdown-item",
  lede: "One line in a dropdown menu, as a link or a small form.",
  uses: ["icon"],
  examples: [
    {
      id: "basic",
      title: "Links and forms",
      text: "It's a link by default. Any other <code>method</code> sends a form, with <code>@csrf</code> and <code>@method</code> already in it, so Log out and Delete work from the menu.",
      blade: `<x-pt.dropdown label="Account">\n    <x-pt.dropdown-item href="/profile" icon="user" active>Profile</x-pt.dropdown-item>\n    <x-pt.dropdown-item href="/settings" icon="gear">Settings</x-pt.dropdown-item>\n    <x-pt.dropdown-item href="/logout" method="POST" icon="sign-out">Log out</x-pt.dropdown-item>\n</x-pt.dropdown>`,
      html: `<ul class="dropdown-menu ui-menu">\n  <li><a class="dropdown-item active" href="/profile" aria-current="true">${svg("user")}Profile</a></li>\n  <li><a class="dropdown-item" href="/settings">${svg("gear")}Settings</a></li>\n  <li>\n    <form method="POST" action="/logout" class="m-0">\n      <input type="hidden" name="_token" value="…">\n      <button type="submit" class="dropdown-item">${svg("sign-out")}Log out</button>\n    </form>\n  </li>\n</ul>`,
      preview: `<ul class="dropdown-menu ui-menu show position-static">\n  <li><a class="dropdown-item active" href="#" aria-current="true">${svg("user")}Profile</a></li>\n  <li><a class="dropdown-item" href="#">${svg("gear")}Settings</a></li>\n  <li><button type="button" class="dropdown-item">${svg("sign-out")}Log out</button></li>\n</ul>`,
    },
  ],
  options: [
    ["href", "required", "Where it goes, or where the form is sent."],
    ["method", "GET", "<code>POST</code>, <code>PUT</code>, <code>PATCH</code> or <code>DELETE</code> sends a form instead."],
    ["icon", "none", "An icon before the text."],
    ["danger", "false", "Red text, for actions like Delete."],
    ["active", "false", "Marks the current choice."],
  ],
  a11y: ["<b>Keyboard.</b> Link items are links and form items are submit buttons, so both work with the keyboard."],
  source: `{{-- One line in x-pt.dropdown. A method other than GET sends a form. Docs: /components/dropdown-item --}}
@props(['href', 'method' => 'GET', 'icon' => null, 'danger' => false, 'active' => false])

@php
    $method = strtoupper($method);
    $classes = ['dropdown-item', 'ui-menu-danger' => $danger, 'active' => $active];
@endphp

<li>
    @if ($method === 'GET')
        <a href="{{ $href }}" @if ($active) aria-current="true" @endif {{ $attributes->class($classes) }}>
            @if ($icon) <x-pt.icon :name="$icon" /> @endif
            {{ $slot }}
        </a>
    @else
        <form method="POST" action="{{ $href }}" class="m-0">
            @csrf
            @if ($method !== 'POST')
                @method($method)
            @endif
            <button type="submit" {{ $attributes->class($classes) }}>
                @if ($icon) <x-pt.icon :name="$icon" /> @endif
                {{ $slot }}
            </button>
        </form>
    @endif
</li>
`,
};

const DELETE_BODY = "Order #1042 and its 3 items will be deleted. You can't undo this.";

export const MODAL: UiComponent = {
  id: "modal",
  name: "Pop-up (modal)",
  group: "actions",
  tag: "x-pt.modal",
  lede: "A pop-up window over the page, using Bootstrap's JavaScript.",
  uses: ["button"],
  examples: [
    {
      id: "basic",
      title: "With buttons at the bottom",
      text: 'Give it an <code>id</code>, and point a button at it with <code>data-bs-toggle="modal" data-bs-target="#id"</code>. The preview draws it open.',
      blade: `<x-pt.button data-bs-toggle="modal" data-bs-target="#edit-address">Change address</x-pt.button>\n\n<x-pt.modal id="edit-address" title="Delivery address">\n    <x-pt.input name="address" label="Address" value="12 Jalan Bunga" />\n    <x-slot:footer>\n        <x-pt.button variant="ghost" data-bs-dismiss="modal">Cancel</x-pt.button>\n        <x-pt.button type="submit">Save address</x-pt.button>\n    </x-slot:footer>\n</x-pt.modal>`,
      html: `${btnHtml({ label: "Change address", attrs: 'data-bs-toggle="modal" data-bs-target="#edit-address"' })}\n\n<div class="modal fade ui-modal" id="edit-address" tabindex="-1" aria-labelledby="edit-address-title" aria-hidden="true">\n  <div class="modal-dialog modal-dialog-centered">\n${modalContent("edit-address", "Delivery address", `\n        <div class="ui-field">\n          <label for="address" class="ui-label">Address</label>\n          <input type="text" id="address" name="address" value="12 Jalan Bunga" class="ui-input">\n        </div>\n      `, `${btnHtml({ label: "Cancel", variant: "ghost", attrs: 'data-bs-dismiss="modal"' })}\n        ${btnHtml({ label: "Save address", type: "submit" })}`)}\n  </div>\n</div>`,
      preview: openModal(
        modalContent("edit-address", "Delivery address", `\n        <div class="ui-field">\n          <label for="address" class="ui-label">Address</label>\n          <input type="text" id="address" value="12 Jalan Bunga" class="ui-input">\n        </div>\n      `, `${btnHtml({ label: "Cancel", variant: "ghost" })}\n        ${btnHtml({ label: "Save address" })}`),
      ),
    },
  ],
  options: [
    ["id", "required", 'A unique name. The button that opens it uses it: <code>data-bs-target="#edit-address"</code>.'],
    ["title", "required", "The heading at the top."],
    ["size", "normal", "<code>sm</code>, <code>lg</code> or <code>xl</code> for a narrower or wider pop-up."],
    ["footer (slot)", "none", "Buttons at the bottom."],
  ],
  a11y: ["<b>Focus.</b> Bootstrap's JavaScript keeps focus inside while it's open, closes it with Escape and gives focus back to the button.", "<b>Name.</b> The title names the pop-up for screen readers, with <code>aria-labelledby</code>."],
  source: `{{-- Pop-up (Bootstrap's JavaScript): <x-pt.modal id="…" title="…">…</x-pt.modal>. Docs: /components/modal --}}
@props(['id', 'title', 'size' => null, 'footer' => null])

<div id="{{ $id }}" tabindex="-1" aria-labelledby="{{ $id }}-title" aria-hidden="true" {{ $attributes->class(['modal fade ui-modal']) }}>
    <div @class(['modal-dialog modal-dialog-centered', 'modal-' . $size => $size])>
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="ui-modal-title" id="{{ $id }}-title">{{ $title }}</h2>
                <x-pt.button variant="ghost" size="sm" icon="x" label="Close" class="ms-auto" data-bs-dismiss="modal" />
            </div>
            <div class="modal-body">
                {{ $slot }}
            </div>
            @if ($footer)
                <div class="modal-footer">{{ $footer }}</div>
            @endif
        </div>
    </div>
</div>
`,
  icons: ["x"],
};

export const CONFIRM_DELETE: UiComponent = {
  id: "confirm-delete",
  name: "Confirm delete",
  group: "actions",
  tag: "x-pt.confirm-delete",
  lede: "A Delete button that asks first, in a pop-up.",
  uses: ["button", "modal"],
  icons: ["trash", "x"],
  examples: [
    {
      id: "basic",
      title: "In a table row",
      text: "Give it the <code>action</code> to send the delete to, and say what will be deleted in the slot. Only the button in the pop-up sends the form, with <code>@csrf</code> and <code>@method('DELETE')</code> already in it.",
      blade: `<x-pt.confirm-delete action="/orders/1042" title="Delete order #1042?" size="sm">\n    ${DELETE_BODY}\n</x-pt.confirm-delete>`,
      html: `${btnHtml({ label: "Delete", variant: "soft", color: "danger", size: "sm", icon: "trash", attrs: 'data-bs-toggle="modal" data-bs-target="#confirm-delete-1042"' })}\n\n<div class="modal fade ui-modal" id="confirm-delete-1042" tabindex="-1" aria-labelledby="confirm-delete-1042-title" aria-hidden="true">\n  <div class="modal-dialog modal-dialog-centered">\n${modalContent("confirm-delete-1042", "Delete order #1042?", DELETE_BODY, `${btnHtml({ label: "Keep it", variant: "ghost", attrs: 'data-bs-dismiss="modal"' })}\n        <form method="POST" action="/orders/1042" class="m-0">\n          <input type="hidden" name="_token" value="…">\n          <input type="hidden" name="_method" value="DELETE">\n          ${btnHtml({ label: "Delete", color: "danger", type: "submit" })}\n        </form>`)}\n  </div>\n</div>`,
      preview: openModal(modalContent("confirm-delete-1042", "Delete order #1042?", DELETE_BODY, `${btnHtml({ label: "Keep it", variant: "ghost" })}\n        ${btnHtml({ label: "Delete", color: "danger" })}`)),
    },
  ],
  options: [
    ["action", "required", "Where to send the delete, like <code>route('orders.destroy', $order)</code>."],
    ["title", "Delete this?", "The pop-up's heading."],
    ["label", "Delete", "Text on both buttons."],
    ["size", "normal", "<code>sm</code> for a table row."],
    ["icon-only", "false", "Shows only the bin icon. The label shows as a tooltip, and screen readers read it."],
  ],
  a11y: ["<b>Safe default.</b> Focus moves to the pop-up, and Keep it comes first, so pressing Enter by accident doesn't delete."],
  usage: `@foreach ($orders as $order)
    <tr>
        <td>#{{ $order->number }}</td>
        <td class="text-end">
            <x-pt.confirm-delete :action="route('orders.destroy', $order)" :title="'Delete order #' . $order->number . '?'" size="sm" icon-only>
                The order and its items will be deleted. You can't undo this.
            </x-pt.confirm-delete>
        </td>
    </tr>
@endforeach`,
  source: `{{-- Delete button that asks first, with the DELETE form ready. Docs: /components/confirm-delete --}}
@props(['action', 'title' => 'Delete this?', 'label' => 'Delete', 'size' => null, 'iconOnly' => false])

@php $id = $attributes->get('id', 'confirm-delete-' . substr(md5($action), 0, 8)); @endphp

@if ($iconOnly)
    <x-pt.button variant="soft" color="danger" :size="$size" icon="trash" :label="$label"
        data-bs-toggle="modal" data-bs-target="#{{ $id }}" />
@else
    <x-pt.button variant="soft" color="danger" :size="$size" icon="trash"
        data-bs-toggle="modal" data-bs-target="#{{ $id }}">{{ $label }}</x-pt.button>
@endif

<x-pt.modal :id="$id" :title="$title">
    {{ $slot }}
    <x-slot:footer>
        <x-pt.button variant="ghost" data-bs-dismiss="modal">Keep it</x-pt.button>
        <form method="POST" action="{{ $action }}" class="m-0">
            @csrf
            @method('DELETE')
            <x-pt.button type="submit" color="danger">{{ $label }}</x-pt.button>
        </form>
    </x-slot:footer>
</x-pt.modal>
`,
};
