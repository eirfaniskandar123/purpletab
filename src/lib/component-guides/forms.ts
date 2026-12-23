import type { ComponentGuides } from "./types";

export const FORMS: ComponentGuides = {
  input: [
    {
      h: "When to use",
      p: ["Use it for any short answer that people type: a name, an email, a price. When the answers are known in advance, let people pick, because picking can't be misspelled."],
      table: {
        head: ["The answer", "Use"],
        rows: [
          ["More than one line", "[Text area](/components/textarea)"],
          ["One of a fixed list", "[Dropdown](/components/select) or [Radio group](/components/radio)"],
          ["A day this month or next", "[Date picker](/components/date-picker)"],
          ["A birthday", "This one, with `type=\"date\"`"],
        ],
      },
    },
    {
      h: "Extra attributes",
      p: ["Anything that isn't in the options goes straight to the `<input>`. The right ones bring up the right phone keyboard and let the browser fill in the answer:"],
      code: {
        title: "Blade",
        code: `<x-pt.input name="phone" label="Phone" type="tel" autocomplete="tel" />
<x-pt.input name="price" label="Price" prefix="RM" type="number" min="0" step="0.01" />
<x-pt.input name="code" label="Six-digit code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" />`,
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**The placeholder as a label.** It's gone as soon as someone types, and then nobody can tell what the field was for.",
        "**An empty date on an edit form.** With `type=\"date\"`, pass text like `$order->due_on->format('Y-m-d')`. The Date picker takes Carbon dates as they are.",
        "**Two forms with the same field name.** Both would show the same error and share an id. Give one of them its own `id`, and different names if both can fail.",
      ],
    },
  ],
  textarea: [
    {
      h: "When to use",
      p: ["Use it when the answer may run past one line, like delivery notes, a complaint or a product description. The starting height is a hint: 2 or 3 rows ask for a sentence, and 8 ask for a few paragraphs."],
      after: "For a name or a street, a [Text field](/components/input) is better. Enter then sends the form, where here it starts a new line.",
    },
    {
      h: "Showing it later",
      p: ["Line breaks are saved, but HTML shows them as spaces. Keep them on the page like this:"],
      code: {
        title: "Blade",
        code: `<x-pt.textarea name="notes" label="Delivery notes" rows="4" maxlength="500"
    help="Up to 500 characters." :value="$order->notes" />

{{-- On the order page: escape the text first, then turn line breaks into <br> --}}
<p>{!! nl2br(e($order->notes)) !!}</p>`,
      },
      after: "Keep the `e()`. Without it, a customer's note could run a script on your page. Repeat the limit in your rules too, as `max:500`.",
    },
  ],
  select: [
    {
      h: "When to use",
      p: ["This is the safe choice for a list of about 6 to 15 options. It needs no script, and phones open their own full-size picker."],
      table: {
        head: ["Your list", "Use"],
        rows: [
          ["2 to 5 options worth seeing at once", "[Radio group](/components/radio)"],
          ["Long enough to need search, like countries", "[Select menu](/components/select-menu)"],
          ["Several answers allowed", "A few [Checkboxes](/components/checkbox)"],
          ["On or off", "[Switch](/components/switch)"],
        ],
      },
    },
    {
      h: "Choices from a table",
      p: ["`pluck` gives the `value => text` shape that `options` expects. The rule makes sure that the id sent back is a real one:"],
      code: {
        title: "Laravel",
        code: `// Controller
$branches = Branch::orderBy('name')->pluck('name', 'id');

// Rules
'branch_id' => ['required', 'exists:branches,id'],

{{-- Blade --}}
<x-pt.select name="branch_id" label="Branch" :options="$branches"
    :value="$order->branch_id" placeholder="Choose a branch" />`,
      },
      after: "It holds one value. Adding `multiple` doesn't work, because the component compares each option with a single answer.",
    },
  ],
  "select-menu": [
    {
      h: "When to use",
      p: ["Choose this over the [plain Dropdown](/components/select) when the list needs something the browser can't draw: a search box, a colour dot for a status, or a price beside each name."],
      list: [
        "**Under about 8 plain options,** the plain one is lighter and works the same everywhere.",
        "**Over about 12 options,** turn on `search`. Typing three letters beats scrolling.",
        "**Thousands of options,** like every customer, are too many. They're all written into the page, so use a search page for those.",
      ],
    },
    {
      h: "Statuses with colours",
      p: ["Build the options where the statuses live, so the menu and your [Badges](/components/badge) always use the same colour:"],
      code: {
        title: "Blade",
        code: `@php
    $statuses = [
        'pending' => ['text' => 'Pending', 'dot' => 'secondary'],
        'paid' => ['text' => 'Paid', 'dot' => 'success'],
        'refunded' => ['text' => 'Refunded', 'dot' => 'danger', 'note' => 'Emails the customer'],
    ];
@endphp

<x-pt.select-menu name="status" label="Status" :options="$statuses" :value="$order->status" />`,
      },
      after: "The real `<select>` still fires `change`, so a script that listened to your old dropdown keeps working.",
    },
  ],
  checkbox: [
    {
      h: "When to use",
      p: ["Use a checkbox when the answer counts only once the form is sent: agreeing to terms, or adding gift wrap. Use a [Switch](/components/switch) for a setting that is on or off, and a [Radio group](/components/radio) when only one answer can be true."],
      after: "Word the label so that a tick means yes. \"Send me offers\" is clear, and \"Don't send me offers\" makes people stop and think.",
    },
    {
      h: "Several answers",
      p: ["Put each id in the name. Every box then has its own id, and each keeps its own state after a validation error:"],
      code: {
        title: "Laravel",
        code: `@foreach ($tags as $tag)
    <x-pt.checkbox name="tags[{{ $tag->id }}]" :label="$tag->name"
        :checked="$product->tags->contains($tag)" />
@endforeach

// Controller: the ids are the keys
$product->tags()->sync(array_keys($request->input('tags', [])));`,
      },
      after: "With `name=\"tags[]\"` on every box, they'd all share one id, and one tick would bring them all back ticked after an error.",
    },
    {
      h: "Common mistakes",
      list: [
        "**A missing value.** Browsers leave an unticked box out of the form. Read it with `$request->boolean('newsletter')`, which gives false.",
        "**The wrong rule for terms.** Use `accepted` and not `required`. It passes only for a real yes, where `required` also lets a 0 through.",
      ],
    },
  ],
  switch: [
    {
      h: "When to use",
      p: ["People expect a switch to act at once, like the ones in a phone's settings. If they still have to press Save, a [Checkbox](/components/checkbox) is more honest."],
    },
    {
      h: "Saving straight away",
      p: ["The switch is a form field and doesn't save by itself. Send its form when it changes:"],
      code: {
        title: "Laravel",
        code: `<form method="POST" action="/settings/receipts">
    @csrf
    @method('PATCH')
    <x-pt.switch name="email_receipts" label="Email receipts to customers"
        :checked="$shop->email_receipts" onchange="this.form.requestSubmit()" />
</form>

// Controller
$shop->update(['email_receipts' => $request->boolean('email_receipts')]);

return back()->with('success', 'Your setting is saved.');`,
      },
      after: "`boolean()` matters here. A switch that's off sends nothing, so `$request->email_receipts` would be empty and not false.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Two labels.** \"On / Off\" beside a switch leaves people guessing which side is which. Name the setting and let the switch show the state.",
        "**Waiting for an error message.** A switch doesn't show validation errors. For something people must agree to, use a checkbox.",
      ],
    },
  ],
  radio: [
    {
      h: "When to use",
      p: ["Radio buttons show every option without a click, which helps when people should compare them. Two to five is the comfortable range. Past that, the form gets long and a [Dropdown](/components/select) reads better."],
      after: "Start with the most common answer chosen when there is one. Leave it empty for questions like gender or a payment plan, so nobody sends an answer they didn't choose.",
    },
    {
      h: "Showing the price",
      p: ["Put what people need for the decision in the option's text:"],
      code: {
        title: "Blade",
        code: `<x-pt.radio name="delivery" label="Delivery" value="standard" :options="[
    'standard' => 'Standard, 3 to 5 days (RM 8)',
    'express' => 'Express, next working day (RM 15)',
    'pickup' => 'Pick up in store (free)',
]" />`,
      },
      after: "Rule: `'delivery' => ['required', 'in:standard,express,pickup']`. Work out the price again on the server from that word. Never trust a price sent by the form.",
    },
    {
      h: "Common mistakes",
      list: [
        "**No way back.** Once a radio is chosen, it can't be cleared. If skipping is allowed, add an option like \"No preference\".",
        "**`inline` with long text.** Side by side suits Yes and No. Sentences wrap, and then it's hard to see which circle goes with which words.",
      ],
    },
  ],
  file: [
    {
      h: "When to use",
      p: ["Use it for one file sent with a form, like a product photo or a receipt. The preview shows the first image chosen, before anything is uploaded."],
    },
    {
      h: "Saving a photo",
      code: {
        title: "Laravel",
        code: `<form method="POST" action="/products" enctype="multipart/form-data">
    @csrf
    <x-pt.file name="photo" label="Photo" accept="image/*" preview help="JPG or PNG, up to 2 MB." />
    <x-pt.button type="submit">Save product</x-pt.button>
</form>

// Controller
$request->validate(['photo' => ['required', 'image', 'max:2048']]); // in KB
$path = $request->file('photo')->store('products', 'public');`,
      },
      after: "`accept` only filters what the file window offers. People can still get round it, so the `image` rule is the real check.",
    },
    {
      h: "Common mistakes",
      list: [
        "**The file is always missing.** Without `enctype` on the form, the browser sends only the file's name.",
        "**A big file fails with an odd message.** PHP has its own limits, `upload_max_filesize` and `post_max_size`. Raise both above your Laravel rule.",
        "**The field is empty after an error.** Browsers never refill a file field. Tell people to pick the file again.",
      ],
    },
  ],
  range: [
    {
      h: "When to use",
      p: ["A slider suits a rough amount, where the feel matters more than the number: a discount, a volume, a zoom level. It's a poor way to enter an exact price or a quantity. Use a [Text field](/components/input) with `type=\"number\"` there."],
      after: "Think about the size of a step on a phone. A slider from 0 to 1,000 moves by several units for each pixel, so use a bigger `step`.",
    },
    {
      h: "A live result",
      p: ["The label shows the number. If that number leads to another one, show that too:"],
      code: {
        title: "Blade",
        code: `<x-pt.range name="discount" label="Discount (%)" max="50" step="5" :value="10" data-price="248" />
<p>New price: RM <output id="new-price">223.20</output></p>

<script>
document.getElementById('discount').addEventListener('input', (e) => {
    const price = e.target.dataset.price * (1 - e.target.value / 100);
    document.getElementById('new-price').value = price.toFixed(2);
});
</script>`,
      },
      after: "Without a `label`, the slider doesn't show its value at all. Put the unit in the label, because the number stands alone.",
    },
  ],
  search: [
    {
      h: "When to use",
      p: ["Use it on a page with one list and a search, like a help centre or a product page. On an admin table with filter menus, use the [Table toolbar](/components/table-toolbar), which joins both in one form."],
    },
    {
      h: "Reading the search",
      code: {
        title: "ProductController.php",
        code: `$products = Product::query()
    ->when($request->string('q')->trim()->value(), fn ($query, $q) => $query
        ->where(fn ($w) => $w
            ->where('name', 'like', "%{$q}%")
            ->orWhere('sku', 'like', "%{$q}%")))
    ->latest()
    ->paginate(20)
    ->withQueryString();`,
      },
      after: "The inner `where` keeps the two searches in brackets. Without it, the `or` would skip other conditions, like showing only this shop's products.",
    },
    {
      h: "Common mistakes",
      list: [
        "**A filter disappears after searching.** Filters with one value, like `?status=paid`, are kept. A list like `?status[]=paid` isn't. The Table toolbar keeps those.",
        "**No results, no words.** Say what was searched for and link back to the full list. [Empty state](/components/empty) has room for both.",
        "**Two on one page.** Both would have the id `q`. Give the second one another `name`.",
      ],
    },
  ],
  "colour-field": [
    {
      h: "When to use",
      p: ["Use it when any colour is a good answer, like a shop's brand colour or a calendar label. If only six colours fit your design, offer those with a [Radio group](/components/radio) or a [Select menu](/components/select-menu) with dots."],
    },
    {
      h: "Using the colour",
      p: ["Check the code before you save it. It will end up inside a style, and only a real hex code belongs there:"],
      code: {
        title: "Laravel",
        code: `// Rules
'brand' => ['required', 'regex:/^#[0-9a-f]{6}$/i'],

{{-- Blade --}}
<x-pt.colour-field name="brand" label="Brand colour" :value="$shop->brand" :swatches="true" />

<header style="background-color: {{ $shop->brand }}">{{ $shop->name }}</header>`,
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**Black by accident.** The field starts at `#000000`, so a form that nobody touches sends black. Pass `value=\"\"` when the colour is optional.",
        "**Text nobody can read.** People pick pale yellow and white text vanishes. Choose black or white text from the colour's brightness, or test the pair in the [Contrast checker](/contrast-checker).",
      ],
    },
  ],
  "date-picker": [
    {
      h: "When to use",
      p: ["A calendar helps when the day of the week matters, or when the date is near: deliveries, bookings, a report from Monday to Friday."],
      table: {
        head: ["The date", "Use"],
        rows: [
          ["Near today, or a range", "This picker"],
          ["A birthday or an old invoice", "[Text field](/components/input) with `type=\"date\"`, which people can type in"],
          ["A month only, like a report", "[Dropdown](/components/select)"],
          ["A day and an hour", "This, beside a [Time picker](/components/time-picker)"],
        ],
      },
      after: "The arrows move one month at a time. Getting to 1987 would take hundreds of clicks, which is why a birthday needs a field to type in.",
    },
    {
      h: "A report range",
      p: ["Both days arrive as separate fields. Include the whole last day, or its orders go missing:"],
      code: {
        title: "Laravel",
        code: `<x-pt.date-picker range name="from" end-name="to" label="Period" :max="today()"
    :value="$from" :end-value="$to"
    :error="$errors->first('from') ?: $errors->first('to')" />

// Controller
$data = $request->validate([
    'from' => ['required', 'date'],
    'to' => ['required', 'date', 'after_or_equal:from'],
]);

$orders = Order::whereBetween('created_at', [
    Carbon::parse($data['from'])->startOfDay(),
    Carbon::parse($data['to'])->endOfDay(),
])->get();`,
      },
      after: "The `error` line matters: by itself, a range shows only the first field's error. Repeat `min` and `max` in your rules too, since they only limit the calendar.",
    },
  ],
  "time-picker": [
    {
      h: "When to use",
      p: ["Use it for a time that people choose, like opening hours or the start of a meeting. If only some times are free, such as 9:00, 9:30 and 11:00, list those with a [Radio group](/components/radio) so nobody picks a full slot."],
      after: "It's for a time of day. For a length, like 1 hour 30 minutes, ask for minutes in a [Text field](/components/input).",
    },
    {
      h: "Joining date and time",
      p: ["The day and the time are two fields. Put them together once, in the controller:"],
      code: {
        title: "Laravel",
        code: `<x-pt.date-picker name="day" label="Day" :min="today()" />
<x-pt.time-picker name="time" label="Time" step="15" :times="['09:00', '14:00']" />

// Controller
$data = $request->validate([
    'day' => ['required', 'date', 'after_or_equal:today'],
    'time' => ['required', 'date_format:H:i'],
]);

$startsAt = Carbon::createFromFormat('Y-m-d H:i', "{$data['day']} {$data['time']}", 'Asia/Kuala_Lumpur');`,
      },
      after: "The field sends no time zone, so name one yourself. Otherwise Laravel uses the zone in `config/app.php`, which is UTC in a new project.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Counting on `step` as a rule.** It sets how far + and − move. People can still type 9:07, so check the minutes yourself if only quarters are allowed.",
        "**A shift that ends after midnight.** 22:00 to 06:00 looks like the end comes first. Add a day when the end is earlier than the start.",
      ],
    },
  ],
};
