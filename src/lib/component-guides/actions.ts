import type { ComponentGuides } from "./types";

export const ACTIONS: ComponentGuides = {
  button: [
    {
      h: "When to use",
      p: ["Use a button for something that happens: save, delete, open a pop-up. If it takes people to another page, give it an `href` so it becomes a real link that opens in a new tab too."],
      table: {
        head: ["The action", "Style to pick"],
        rows: [
          ["The one thing the page is for, like Save order", "`solid`, once per screen"],
          ["A second choice beside it, like Save as draft", "`outline` or `soft`"],
          ["Cancel, or a tool in a toolbar", "`ghost`"],
          ["Delete, with a question first", "[Confirm delete](/components/confirm-delete)"],
          ["Four or more actions in a small space", "[Dropdown menu](/components/dropdown)"],
        ],
      },
    },
    {
      h: "Stopping double orders",
      p: ["`loading` is set when the page is drawn. To stop a second click while a form sends, switch the button off as the form leaves:"],
      code: {
        title: "Blade",
        code: `<form method="POST" action="/orders"
    onsubmit="this.querySelector('[type=submit]').disabled = true">
    @csrf
    <x-pt.input name="email" label="Email" type="email" />
    <x-pt.button type="submit">Place order</x-pt.button>
</form>`,
      },
      after: "The browser's own checks run before this, so an empty required field doesn't leave the button stuck.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Nothing happens on click.** The default is `type=\"button\"`, which never sends a form. Add `type=\"submit\"`.",
        "**A disabled link that still opens.** Links can't be disabled, and `loading` on a link only adds the spinner. Leave the link out until it's ready.",
        "**An icon with no name.** Without a `label`, a screen reader says only \"button\".",
      ],
    },
  ],
  "button-group": [
    {
      h: "When to use",
      p: [
        "Use a group for two to five short choices about the same thing, like Day, Week and Month above a chart. The joined edges tell people that the buttons belong together.",
        "The buttons don't wrap. On a phone, a group with long names runs past the edge, so keep each one to a word or an icon.",
      ],
      table: {
        head: ["You want", "Use"],
        rows: [
          ["Each choice to be a page of its own", "[Tabs](/components/tabs) with `variant=\"pills\"`"],
          ["The choice to be sent with a form", "[Radio group](/components/radio)"],
          ["More than five choices", "[Dropdown](/components/select)"],
        ],
      },
    },
    {
      h: "Switching a view",
      p: ["The group draws the buttons. Your script moves `aria-pressed` to the one that was clicked, and the style follows it:"],
      code: {
        title: "Blade",
        code: `<x-pt.button-group label="View">
    <x-pt.button variant="outline" color="secondary" aria-pressed="true" data-view="list">List</x-pt.button>
    <x-pt.button variant="outline" color="secondary" aria-pressed="false" data-view="board">Board</x-pt.button>
</x-pt.button-group>

<script>
const views = document.querySelectorAll('[data-view]');
views.forEach((button) => button.addEventListener('click', () => {
    views.forEach((b) => b.setAttribute('aria-pressed', b === button));
    document.getElementById('orders').dataset.show = button.dataset.view;
}));
</script>`,
      },
    },
  ],
  dropdown: [
    {
      h: "When to use",
      p: ["Use a dropdown menu to tuck away actions that people need now and then. Keep the action they need most outside it, as a normal button, because a menu costs an extra click every time."],
      table: {
        head: ["You need", "Use"],
        rows: [
          ["Actions in a table row", "[Row menu](/components/row-actions)"],
          ["To pick a value for a form", "[Dropdown](/components/select) or [Select menu](/components/select-menu)"],
          ["To filter a list", "[Table toolbar](/components/table-toolbar)"],
        ],
      },
      after: "The names are close, but this menu holds actions. It has no value, so a form never sends anything from it.",
    },
    {
      h: "Common mistakes",
      list: [
        "**The menu is cut off.** A box that scrolls, like the one around a table, cuts off what hangs out of it. The Row menu places itself over the page there.",
        "**Nothing opens.** The menu needs Bootstrap's JavaScript bundle. ui.js doesn't replace it.",
        "**Delete in the middle.** Put it last, after a line, so nobody hits it on the way to Duplicate.",
        "**One item.** A menu with a single action should be a button.",
      ],
    },
  ],
  "dropdown-item": [
    {
      h: "When to use",
      p: ["Each line in a [Dropdown menu](/components/dropdown) is one of these. Leave `method` out when the line opens a page. Set it when the line changes something, because a change shouldn't happen from a plain link."],
      table: {
        head: ["The line", "How to write it"],
        rows: [
          ["Opens the edit page", "`href` only"],
          ["Logs the person out", "`method=\"POST\"`"],
          ["Marks an order as paid", "`method=\"PATCH\"`"],
          ["Deletes something", "`method=\"DELETE\"` and `danger`, with a question"],
        ],
      },
    },
    {
      h: "Asking before deleting",
      p: ["A line with a `method` sends its form as soon as it's clicked. Extra attributes go on the button inside, so a question fits in one line:"],
      code: {
        title: "Blade",
        code: `<x-pt.dropdown-item href="{{ route('orders.destroy', $order) }}" method="DELETE" icon="trash" danger
    onclick="return confirm('Delete order {{ $order->number }}?')">Delete</x-pt.dropdown-item>`,
      },
      after: "These lines bring their own form, and HTML doesn't allow a form inside another form. Keep the menu outside any form on the page.",
    },
  ],
  "confirm-delete": [
    {
      h: "When to use",
      p: [
        "Use it when deleting can't be undone and it's only one thing at a time, like an order or a customer. Say what goes with it: \"Order #1042 and its 3 items will be deleted\" helps more than \"Are you sure?\".",
        "If people can get the item back from a bin, skip the question. Delete straight away and show a message with Undo. For many rows at once, use [Bulk actions](/components/bulk-actions).",
      ],
    },
    {
      h: "The controller side",
      p: ["The pop-up only asks. Your controller still decides whether this person may delete this order:"],
      code: {
        title: "OrderController.php",
        code: `public function destroy(Order $order)
{
    Gate::authorize('delete', $order);

    $order->delete();

    return redirect()->route('orders.index')
        ->with('success', "Order {$order->number} is deleted.");
}`,
      },
      after: "[Flash messages](/components/flash) shows that success line on the next page.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Putting it inside an edit form.** It has its own form, and the browser drops a form inside a form. Place it after the closing tag.",
        "**Two buttons for one address.** The pop-up's id is made from `action`. If the same delete button shows twice on a page, give each its own `id`.",
      ],
    },
  ],
  modal: [
    {
      h: "When to use",
      p: ["Use a pop-up for a short job that belongs to the page behind it, like changing an address on an order. People should be able to finish in under a minute and land back where they were."],
      table: {
        head: ["The job", "Better as"],
        rows: [
          ["Filters or details to read beside the page", "[Side panel](/components/offcanvas)"],
          ["A form with more than about six fields", "Its own page"],
          ["\"Saved\" or \"Copied\"", "[Toast](/components/toast)"],
          ["A yes or no before deleting", "[Confirm delete](/components/confirm-delete)"],
        ],
      },
    },
    {
      h: "A form inside",
      p: ["The footer sits outside your form. Tie the button to the form with the `form` attribute:"],
      code: {
        title: "Blade",
        code: `<x-pt.modal id="edit-address" title="Edit address">
    <form id="address-form" method="POST" action="/orders/{{ $order->id }}/address">
        @csrf
        @method('PUT')
        <x-pt.input name="street" label="Street" :value="$order->street" />
    </form>
    <x-slot:footer>
        <x-pt.button variant="ghost" data-bs-dismiss="modal">Cancel</x-pt.button>
        <x-pt.button type="submit" form="address-form">Save address</x-pt.button>
    </x-slot:footer>
</x-pt.modal>`,
      },
    },
    {
      h: "After an error",
      p: ["When validation fails, Laravel loads the page again and the pop-up is closed, with the error hidden inside. Open it again when one of its fields has an error:"],
      code: {
        title: "Blade",
        code: `@error('street')
    <script>
        addEventListener('DOMContentLoaded', () => bootstrap.Modal.getOrCreateInstance('#edit-address').show());
    </script>
@enderror`,
      },
      after: "This uses the global `bootstrap` from the CDN file. If you load Bootstrap with Vite, set `window.bootstrap` in your own script first.",
    },
  ],
};
