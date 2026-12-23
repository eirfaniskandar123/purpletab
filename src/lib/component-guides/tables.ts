import type { ComponentGuides } from "./types";

export const TABLES: ComponentGuides = {
  "table-toolbar": [
    {
      h: "When to use",
      p: ["It's part of the [Data table](/components/data-table), so you only need it by itself above something else: a grid of product cards, or a [Table](/components/table) with rows you write yourself."],
    },
    {
      h: "Above product cards",
      code: {
        title: "Blade",
        code: `<x-pt.table-toolbar id="products" search="Search products"
    :filters="['category' => ['shirts' => 'Shirts', 'scarves' => 'Scarves']]">
    <x-pt.button icon="plus" :href="route('products.create')">New product</x-pt.button>
</x-pt.table-toolbar>
<x-pt.filter-chips :filters="['category' => ['shirts' => 'Shirts', 'scarves' => 'Scarves']]" />

<div class="row g-3">
    @foreach ($products as $product)
        <div class="col-md-4"><x-pt.card class="h-100" :title="$product->name" /></div>
    @endforeach
</div>`,
      },
      after: "In the controller, a filter arrives as a list: `->when($request->query('category'), fn ($query, $c) => $query->whereIn('category', (array) $c))`.",
    },
    {
      h: "Common mistakes",
      list: [
        "**A button that reloads the page.** The toolbar is a form, and a bare `<button>` in it sends the search. Use the Button component, or a link.",
        "**Other values get lost.** It keeps the sort and nothing else. A `?shop=3` in the address is gone after a search, so put that in the path, like `/shops/3/products`.",
      ],
    },
  ],
  "filter-chips": [
    {
      h: "When to use",
      p: ["Filter menus close after use, and people forget what they picked. Then they wonder where half the orders went. Chips keep the answer in view, right above the rows."],
      after: "The [Data table](/components/data-table) adds them for you. Use them yourself under a [Table toolbar](/components/table-toolbar), with the same `filters`.",
    },
    {
      h: "One list, two places",
      p: ["Write the filters once and pass them to both. A chip then always shows the same words as the menu:"],
      code: {
        title: "Blade",
        code: `@php $filters = ['status' => ['paid' => 'Paid', 'awaiting' => 'Waiting for payment']]; @endphp

<x-pt.table-toolbar id="orders" :filters="$filters" />
<x-pt.filter-chips :filters="$filters" />`,
      },
      after: "The address says `awaiting`, and the chip says Waiting for payment. A filter name that isn't in your list gets no chip, so don't apply it in the controller either.",
    },
  ],
  "bulk-actions": [
    {
      h: "When to use",
      p: ["Add bulk actions when people do the same thing to many rows, like marking 30 orders as shipped. Two or three buttons are enough. Keep rare ones in the [Row menu](/components/row-actions)."],
      after: "Only rows on this page can be ticked. If people need all 2,000 orders at once, give them a separate button that says so.",
    },
    {
      h: "Checking each row",
      p: ["The ids come from the browser, so treat them as a request. Let the query decide which rows this person owns:"],
      code: {
        title: "OrderController.php",
        code: `public function bulk(Request $request)
{
    $data = $request->validate([
        'ids' => ['required', 'array', 'max:100'],
        'ids.*' => ['integer'],
        'action' => ['required', 'in:ship,cancel'],
    ]);

    $count = $request->user()->shop->orders()
        ->whereIn('id', $data['ids'])
        ->where('status', 'paid')
        ->update(['status' => $data['action'] === 'ship' ? 'shipped' : 'cancelled']);

    return back()->with('success', "{$count} of ".count($data['ids']).' orders updated.');
}`,
      },
      after: "\"28 of 30\" tells people that two weren't paid yet. A plain \"Done\" would hide it.",
    },
  ],
  "row-check": [
    {
      h: "When to use",
      p: ["Add it to each row when the table has [Bulk actions](/components/bulk-actions). Without any, leave it out, because a box that leads nowhere makes people look for the button."],
    },
    {
      h: "In your own table",
      p: ["It's a whole cell, `<td>` included, so don't wrap it in another one. Give it the same `id` as the bulk form:"],
      code: {
        title: "Blade",
        code: `<x-pt.bulk-actions id="stock" action="/stock/bulk">
    <x-pt.button size="sm" type="submit" name="action" value="hide">Hide</x-pt.button>
</x-pt.bulk-actions>

<x-pt.table :headers="['Pick', 'Product', 'In stock']">
    @foreach ($products as $product)
        <tr>
            <x-pt.row-check id="stock" :value="$product->id" label="Select {{ $product->name }}" />
            <td>{{ $product->name }}</td>
            <td>{{ $product->stock }}</td>
        </tr>
    @endforeach
</x-pt.table>`,
      },
      after: "The boxes can sit outside the form because each one names it. The count and Select all come from ui.js, and only inside a Data table.",
    },
  ],
  "column-picker": [
    {
      h: "When to use",
      p: ["Offer it on wide tables, from about seven columns, where a packer and an accountant need different ones. On a narrow table it only adds a button."],
      list: [
        "**Leave out the column that names the row.** Without an order number, nobody can tell the rows apart.",
        "**Hide rare columns yourself first.** Most people never open the picker, so what they see at the start matters more.",
      ],
    },
    {
      h: "Where it's remembered",
      p: ["The choice is saved in the browser, by the table's `id` and the page's address. Three things follow from that:"],
      list: [
        "Another computer or browser starts with every column again.",
        "Changing the table's `id` or the page's address forgets the choice.",
        "Two people who share one browser also share the hidden columns.",
      ],
      after: "Hidden columns are still in the page, so this isn't a way to keep figures private. Leave those out in the controller.",
    },
  ],
  "row-actions": [
    {
      h: "When to use",
      p: ["Use it when each row has three or more actions. With one or two, small icon [Buttons](/components/button) in the row save a click. Make the row's name a link to its page as well, because that's where most people click first."],
      after: "It looks like the [Dropdown menu](/components/dropdown) and is made for tables. With ui.js, it opens over a table that scrolls and isn't cut off at the edge.",
    },
    {
      h: "An action that saves",
      p: ["Viewing is a link. Anything that changes the row needs a form, and the button in it gets the same class as the links:"],
      code: {
        title: "Blade",
        code: `<x-pt.row-actions label="Actions for order {{ $order->number }}">
    <a href="{{ route('orders.show', $order) }}" class="ui-dt-item"><x-pt.icon name="eye" />View</a>
    <form method="POST" action="{{ route('orders.copy', $order) }}">
        @csrf
        <button type="submit" class="ui-dt-item"><x-pt.icon name="copy" />Copy</button>
    </form>
</x-pt.row-actions>`,
      },
      after: "Name the row in `label`. In a list of 50 buttons that all say \"Actions\", a screen reader user can't tell which is which.",
    },
  ],
  person: [
    {
      h: "When to use",
      p: ["Use it when a row is about a person, or was done by one. The circle gives the eye something to hold on to in a long list. For a company or a product, plain text reads better, since its initials mean little."],
      after: "It has no option for a photo. To show one, put an [Avatar](/components/avatar) with `src` beside the name.",
    },
    {
      h: "Malaysian names",
      p: ["Initials come from the first two words, as they're written. That's fine for Daniel Tan. For Aisyah binti Rahman it gives \"Ab\", so pass your own:"],
      code: {
        title: "Blade",
        code: `@php
    $words = preg_split('/\\s+/', preg_replace('/\\b(bin|binti|a\\/l|a\\/p)\\s/i', '', $customer->name));
    $initials = mb_strtoupper(mb_substr($words[0], 0, 1) . (count($words) > 1 ? mb_substr(end($words), 0, 1) : ''));
@endphp

<x-pt.person :name="$customer->name" :email="$customer->email" :initials="$initials" />`,
      },
      after: "Now it's AR. If you need this on many pages, move it to a method on the model.",
    },
  ],
  "table-footer": [
    {
      h: "When to use",
      p: ["It's the bottom row of the [Data table](/components/data-table). Use it by itself under a grid of cards or your own table, when people should choose how many they see. If they shouldn't, [Pagination](/components/pagination) is enough."],
    },
    {
      h: "Rows per page",
      p: ["The menu joins the toolbar's form, so both need the same `id`. Accept only the numbers you offer:"],
      code: {
        title: "Laravel",
        code: `$perPage = (int) $request->query('per_page', 10);
$perPage = in_array($perPage, [10, 25, 50], true) ? $perPage : 10;

$products = Product::latest()->paginate($perPage)->withQueryString();

{{-- Blade --}}
<x-pt.table-toolbar id="products" />
…
<x-pt.table-footer id="products" :rows="$products" noun="products" />`,
      },
      after: "Skip that line and someone can ask for `?per_page=1000000`, which could load your whole table into memory.",
    },
    {
      h: "Common mistakes",
      list: [
        "**No count.** \"Showing 1–10 of 248\" needs the total, which `->simplePaginate()` never looks up.",
        "**Filters lost on page 2.** Add `->withQueryString()` in the controller, or the page links drop everything else in the address.",
      ],
    },
  ],
};
