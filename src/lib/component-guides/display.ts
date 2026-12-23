import type { ComponentGuides } from "./types";

export const DISPLAY: ComponentGuides = {
  card: [
    {
      h: "When to use",
      p: ["A card says \"these things belong together\". Use it for an order in a list, a group of settings, or a plan to choose. If everything on the page is in a card, nothing stands out, so leave long text and single tables without one."],
      table: {
        head: ["The content", "Use"],
        rows: [
          ["One number with its change", "[Stat card](/components/stat)"],
          ["Labels with their values", "A card with a [Details list](/components/details) inside"],
          ["Many items with the same fields", "[Table](/components/table)"],
          ["A short list of links", "[List group](/components/list-group)"],
        ],
      },
    },
    {
      h: "An order summary",
      code: {
        title: "Blade",
        code: `<x-pt.card :title="'Order #' . $order->number" heading="h2">
    <x-slot:aside><x-pt.badge color="success" dot>Paid</x-pt.badge></x-slot:aside>
    <x-pt.details :items="['Customer' => $order->customer_name, 'Total' => 'RM ' . $order->total]" />
    <x-slot:footer>
        <x-pt.button size="sm" :href="route('orders.edit', $order)">Edit</x-pt.button>
    </x-slot:footer>
</x-pt.card>`,
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**An `aside` that doesn't show.** It sits beside the title, so a card without a `title` leaves it out.",
        "**A button in a linked card.** With `href`, the whole card is one link. A link inside a link breaks the page, so link the card or give it buttons, never both.",
        "**A card in a card.** Two borders and two paddings make a box that's mostly edges. Use a [Divider](/components/divider) inside instead.",
      ],
    },
  ],
  badge: [
    {
      h: "When to use",
      p: ["Use a badge for a word or a number that people look for while they scan a page, like Paid, Draft or 12 unread. Keep it to one or two words."],
      list: [
        "**It isn't a button.** If a click should do something, use a small [Button](/components/button).",
        "**It isn't a message.** A full sentence belongs in an [Alert](/components/alert).",
        "**It isn't a filter.** [Filter chips](/components/filter-chips) have a way to remove them.",
      ],
    },
    {
      h: "One place for colours",
      p: ["When every page picks its own colour, Paid ends up green here and blue there. Keep the choice with the status:"],
      code: {
        title: "OrderStatus.php",
        code: `enum OrderStatus: string
{
    case Pending = 'pending';
    case Paid = 'paid';
    case Refunded = 'refunded';

    public function color(): string
    {
        return match ($this) {
            self::Pending => 'secondary',
            self::Paid => 'success',
            self::Refunded => 'danger',
        };
    }
}

{{-- Blade --}}
<x-pt.badge :color="$order->status->color()" dot>{{ ucfirst($order->status->value) }}</x-pt.badge>`,
      },
      after: "Always write the word too. About 1 man in 12 has trouble telling red from green, so a coloured dot alone won't do.",
    },
  ],
  stat: [
    {
      h: "When to use",
      p: ["A stat card answers one question at a glance, like \"How much did the shop sell today?\". Three or four in a row work well. With eight, people stop reading them, so move the rest to a report."],
      after: "Always say what the change is measured against, in `hint`. \"+12%\" means nothing without \"vs last month\".",
    },
    {
      h: "Working out change",
      code: {
        title: "Laravel",
        code: `$today = Order::whereDate('created_at', today())->sum('total');
$before = Order::whereDate('created_at', today()->subDay())->sum('total');

$change = $before > 0
    ? sprintf('%+d%%', round(($today - $before) / $before * 100))
    : null;

{{-- Blade --}}
<x-pt.stat label="Sales today" :value="'RM ' . number_format($today, 2)"
    :change="$change" hint="vs yesterday" :href="route('reports.sales')" />`,
      },
      after: "The `null` covers a day with no sales, where dividing by zero would stop the page. The card then leaves the change out.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Red for good news.** A change that starts with a minus is always red. Fewer refunds is good, so for those put the words in `hint` and leave `change` out.",
        "**The wrong minus.** Only a plain hyphen counts. The longer sign − from a number formatter shows a fall in green.",
      ],
    },
  ],
  avatar: [
    {
      h: "When to use",
      p: ["Use an avatar where people look for a person: a comment, a team list, the account menu. In a table with names and emails, the [Person cell](/components/person) already has one."],
      after: "The two choose initials in different ways. This one takes the first and the last word, so Aisyah binti Rahman is AR. The Person cell takes the first two words.",
    },
    {
      h: "A colour per person",
      p: ["Pick the colour from the id. Each person then keeps the same one on every page:"],
      code: {
        title: "Blade",
        code: `@php $colours = ['primary', 'success', 'warning', 'info']; @endphp

@foreach ($team as $member)
    <x-pt.avatar :name="$member->name" :color="$colours[$member->id % count($colours)]"
        :src="$member->photo ? Storage::url($member->photo) : null" />
@endforeach`,
      },
      after: "The initials show only when there's no `src`. A picture that has been deleted shows as a broken image, so clear the address when you delete the file.",
    },
  ],
  details: [
    {
      h: "When to use",
      p: ["Use it for one thing with many facts, like an order, a customer or a booking. A [Table](/components/table) is for many things with the same facts. If you'd have a table with one row, you want this."],
    },
    {
      h: "Badges and links",
      p: ["Text in `items` is always shown as text, so HTML in it won't work. Write those rows yourself, under the others:"],
      code: {
        title: "Blade",
        code: `<x-pt.details :items="[
    'Customer' => $order->customer_name,
    'Ordered' => $order->created_at->format('j M Y, g:i a'),
    'Discount' => $order->discount,
]">
    <div class="ui-details-row">
        <dt>Status</dt>
        <dd><x-pt.badge color="success" dot>Paid</x-pt.badge></dd>
    </div>
</x-pt.details>`,
      },
      after: "Empty text and `null` show a dash, while a 0 stays a 0. That way, \"no discount given\" and \"nobody filled this in\" look different.",
    },
  ],
  "list-group": [
    {
      h: "When to use",
      p: ["Use it for a short menu inside a page, like the parts of a settings screen, or for a handful of lines with an icon. For the main menu of the app, use the [Sidebar](/components/sidebar), which finds the current page for you."],
    },
    {
      h: "Marking the page",
      p: ["`active` is compared with the text of each item. If the text is translated, give both the same translation:"],
      code: {
        title: "Blade",
        code: `<x-pt.list-group :active="$current" :items="[
    __('Profile') => route('settings.profile'),
    __('Password') => route('settings.password'),
    __('Team') => route('settings.team'),
]" />

{{-- In the controller: 'current' => __('Password') --}}`,
      },
      after: "The text is also the key, so two items with the same text become one. The later link wins.",
    },
  ],
  accordion: [
    {
      h: "When to use",
      p: ["An accordion works when people want one or two sections out of many, like the questions on a help page. If most people need most of it, plain headings are faster to read."],
      table: {
        head: ["The content", "Use"],
        rows: [
          ["Parts people switch between often", "[Tabs](/components/tabs)"],
          ["Steps that must all be done", "[Steps](/components/steps), one page each"],
          ["A price or a warning", "Plain text that's always in view"],
        ],
      },
    },
    {
      h: "Good to know",
      list: [
        "Sections open on their own. Opening one doesn't close the others, so people can compare two answers.",
        "Searching a page with Ctrl F may miss text in a closed section. Put the words people search for in the titles.",
        "Closed sections are still in the page. Don't use one to hide something that a visitor shouldn't see.",
      ],
    },
  ],
  "accordion-item": [
    {
      h: "When to use",
      p: ["Use one item for each question or topic in an [Accordion](/components/accordion). Write the title as people would ask it, like \"When will my order arrive?\", so they can choose without opening it."],
    },
    {
      h: "Questions you store",
      p: ["Each item makes its id from the title. Two items called \"Delivery\" would open and close together, so pass your own `id` when titles come from people:"],
      code: {
        title: "Blade",
        code: `<x-pt.accordion>
    @foreach ($questions as $question)
        <x-pt.accordion-item :title="$question->title" :id="'question-' . $question->id" :open="$loop->first">
            {{ $question->answer }}
        </x-pt.accordion-item>
    @endforeach
</x-pt.accordion>`,
      },
      after: "With a form inside, open the item again after an error: `:open=\"$errors->has('email')\"`. The message would be hidden otherwise.",
    },
  ],
  timeline: [
    {
      h: "When to use",
      p: ["Use a timeline for what has already happened, with the time it happened: an order's history, a support ticket, who changed what. For steps still to come in a form, use [Steps](/components/steps)."],
      after: "Put the newest first in a log, where people ask \"what changed?\". Put the oldest first for a story, like a parcel on its way. The component keeps the order you give it.",
    },
    {
      h: "From a log table",
      code: {
        title: "Laravel",
        code: `$colours = ['created' => 'primary', 'paid' => 'success', 'refunded' => 'danger'];

$events = $order->events()->latest()->limit(20)->get()->map(fn ($event) => [
    'title' => ucfirst($event->type),
    'time' => $event->created_at->diffForHumans(),
    'text' => $event->note,
    'color' => $colours[$event->type] ?? 'primary',
])->all();

{{-- Blade --}}
<x-pt.timeline :items="$events" />`,
      },
      after: "\"2 hours ago\" is friendly for today and vague for last year. Switch to a full date once an event is more than a week old.",
    },
  ],
  progress: [
    {
      h: "When to use",
      p: ["Use it when you know both numbers: how much is done, and how much there is. If you can't tell how long something takes, a [Spinner](/components/spinner) is more honest than a bar that stops at 90%."],
      table: {
        head: ["You're showing", "Use"],
        rows: [
          ["One job or one goal", "This bar"],
          ["Several branches, each with a target", "[Meter list](/components/meter-list)"],
          ["How a total is split", "[Segmented bar](/components/segmented-bar)"],
          ["Which part of a form people are on", "[Steps](/components/steps)"],
        ],
      },
    },
    {
      h: "A sales goal",
      code: {
        title: "Blade",
        code: `<x-pt.progress label="December sales" :value="$sold" :max="$goal"
    :color="$sold >= $goal ? 'success' : 'primary'" />
<p class="ui-help">RM {{ number_format($sold) }} of RM {{ number_format($goal) }}</p>`,
      },
      after: "The bar stops at 100%, even at 130% of the goal. Write the real numbers under it, or a great month looks like an ordinary one.",
    },
  ],
  empty: [
    {
      h: "When to use",
      p: ["An empty page looks broken. Say why there's nothing and what to do first. There are two reasons, and each needs different words:"],
      table: {
        head: ["Why it's empty", "What to say", "The button"],
        rows: [
          ["Nothing was ever added", "No products yet", "Add a product"],
          ["The search found nothing", "Nothing matches \"batik\"", "Clear the search"],
          ["Everything is done", "No orders to pack", "None. This is good news."],
        ],
      },
    },
    {
      h: "Both in one",
      code: {
        title: "Blade",
        code: `@forelse ($products as $product)
    <x-pt.card :title="$product->name" />
@empty
    @if (request('q'))
        <x-pt.empty title="Nothing matches your search" icon="magnifying-glass">
            Try fewer words.
            <x-slot:action><x-pt.button variant="outline" :href="url()->current()">Clear the search</x-pt.button></x-slot:action>
        </x-pt.empty>
    @else
        <x-pt.empty title="No products yet">
            Add your first product to start selling.
            <x-slot:action><x-pt.button icon="plus" :href="route('products.create')">Add a product</x-pt.button></x-slot:action>
        </x-pt.empty>
    @endif
@endforelse`,
      },
      after: "Inside a table, use the table's own `empty` option. It keeps the headings, so people see what will be there.",
    },
  ],
  icon: [
    {
      h: "When to use",
      p: ["An icon helps people find something they already know, like a bin for Delete. It rarely explains something new. When in doubt, keep the word and add the icon beside it."],
    },
    {
      h: "Icons without words",
      p: ["Give it a `label` when no words beside it say the same thing:"],
      code: {
        title: "Blade",
        code: `{{-- The word says it, so the icon stays silent --}}
<x-pt.icon name="truck" /> Shipped

{{-- Nothing else says it, so the icon has a name --}}
<x-pt.icon name="warning" color="danger" label="Payment failed" />`,
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**A blank space.** The name isn't in your `ui-icons.min.svg`. Add it on the [Icons page](/icons) and save the file again.",
        "**Icons that vanish on a CDN.** Browsers don't draw icons from a file on another site, so the component always reads it from your own.",
        "**An icon that should be a button.** This only draws. For a click, use a [Button](/components/button) with `icon` and `label`.",
      ],
    },
  ],
  table: [
    {
      h: "When to use",
      p: ["Use this table when you write the rows yourself and need little around them. The [Data table](/components/data-table) wraps the same look with search, filters, tick boxes and pages."],
      table: {
        head: ["Your page", "Use"],
        rows: [
          ["A few rows on a dashboard, or an order's items", "This table"],
          ["A list that people search every day", "Data table"],
          ["An old table that already uses the DataTables script", "[Using DataTables](/components/datatables)"],
        ],
      },
    },
    {
      h: "Making sorting work",
      p: ["The headings only change the page address. Your controller does the sorting, and must refuse columns it doesn't know:"],
      code: {
        title: "OrderController.php",
        code: `$sort = in_array($request->query('sort'), ['number', 'total', 'created_at'], true)
    ? $request->query('sort')
    : 'created_at';
$direction = $request->query('direction') === 'asc' ? 'asc' : 'desc';

$orders = Order::orderBy($sort, $direction)->paginate(20)->withQueryString();`,
      },
      after: "Never pass the address straight to `orderBy`. A made-up column name stops the page with an error.",
    },
  ],
  "data-table": [
    {
      h: "When to use",
      p: ["Use it for the lists that people work in: orders, customers, stock. It's more than you need for ten rows on a dashboard, where a plain [Table](/components/table) is enough."],
      table: {
        head: ["How many rows", "How to set it up"],
        rows: [
          ["Up to about 100, all on one page", "`client`, so searching needs no page load"],
          ["More than that", "`->paginate()`, so only one page of rows is loaded"],
        ],
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**Filters by id.** A filter written as `[1 => 'Kedah', 2 => 'Perak']` sends the name, not the number. Use words as keys, like `'kedah' => 'Kedah'`.",
        "**Two tables, one id.** Both would share a form and a list of hidden columns. Give each its own `id`.",
        "**Slow pages.** If each row asks the database for its customer, 50 rows mean 50 extra queries. Load them together with `Order::with('customer')`.",
        "**Trusting the ticked rows.** Anyone can change the ids that a form sends. Look them up again within what this person may change.",
      ],
    },
  ],
};
