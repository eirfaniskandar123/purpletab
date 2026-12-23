import type { ComponentGuides } from "./types";

export const CHARTS: ComponentGuides = {
  "line-chart": [
    {
      h: "When to use",
      p: ["A line answers \"which way is it going?\". It needs an order along the bottom, like days or months. For shops or products, which have no order, a line between them means nothing, so use a [Bar chart](/components/bar-chart)."],
      list: [
        "**Fewer than four points:** a [Column chart](/components/column-chart) shows them better.",
        "**A small trend beside a number:** use a [Sparkline](/components/sparkline).",
        "**Two units, like RM and orders:** draw two charts. They'd share one scale here, and the smaller one would lie flat.",
      ],
    },
    {
      h: "Months with no sales",
      p: ["A database only returns the months that had orders. Fill in the rest, or the line jumps over them as if they never happened:"],
      code: {
        title: "Laravel",
        code: `$totals = Order::where('created_at', '>=', now()->subMonths(11)->startOfMonth())
    ->get(['created_at', 'total'])
    ->groupBy(fn ($order) => $order->created_at->format('Y-m'))
    ->map(fn ($orders) => $orders->sum('total'));

$months = collect(range(11, 0))->map(fn ($back) => now()->startOfMonth()->subMonths($back));

{{-- Blade --}}
<x-pt.line-chart title="Sales" note="Last 12 months" prefix="RM "
    :labels="$months->map->format('M Y')"
    :series="['Sales' => $months->map(fn ($m) => $totals->get($m->format('Y-m'), 0))]" />`,
      },
      after: "Use 0 for \"nothing was sold\". Use `null` for \"not known yet\", like a month to come, and the line has a gap there.",
    },
    {
      h: "Reading it right",
      list: [
        "The scale always includes zero. A change from 1,000 to 1,020 looks almost flat, which is fair, and the tooltip has the exact numbers.",
        "The drawing shows every point at once. Pages apply only after someone presses Show as table.",
      ],
    },
  ],
  "column-chart": [
    {
      h: "When to use",
      p: ["Columns suit a few amounts in time order, up to about 12: sales per month, orders per weekday. With more points than that, a [Line chart](/components/line-chart) is calmer. For names that are long, a [Bar chart](/components/bar-chart) gives them room."],
      table: {
        head: ["The question", "Set it up as"],
        rows: [
          ["Is this week better than last week?", "Two series, side by side"],
          ["What's the total, and what is it made of?", "`stacked`"],
          ["Which months lost money?", "One series, with `colors` for those months"],
        ],
      },
    },
    {
      h: "This year, last year",
      code: {
        title: "Blade",
        code: `<x-pt.column-chart title="Orders by quarter" suffix=" orders"
    :labels="['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec']"
    :series="['2025' => [310, 342, 298, 455], '2026' => [356, 401, 377, 512]]"
    :colors="['2025' => 'secondary']" />`,
      },
      after: "Last year in grey and this year in your main colour tells people which one matters, before they read the legend.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Stacking things that don't add up.** Visits and orders have no shared total, so the height of the column means nothing.",
        "**Losses in a stack.** Stacked columns leave negative numbers out. Put those side by side.",
      ],
    },
  ],
  "bar-chart": [
    {
      h: "When to use",
      p: ["Bars are the easiest chart to read when things have names: best sellers, orders by state, reasons for returns. The names sit on the left, where long ones still fit."],
      after: "For parts of one total, a [Segmented bar](/components/segmented-bar) shows the whole as well. For days and months, use a [Column chart](/components/column-chart).",
    },
    {
      h: "Top sellers",
      p: ["Ask the database for the few you'll show, and not for every product:"],
      code: {
        title: "Laravel",
        code: `$best = OrderItem::join('products', 'products.id', '=', 'order_items.product_id')
    ->selectRaw('products.name, sum(order_items.quantity) as sold')
    ->groupBy('products.id', 'products.name')
    ->orderByDesc('sold')
    ->limit(10)
    ->pluck('sold', 'name');

{{-- Blade --}}
<x-pt.bar-chart title="Best sellers" note="This month" name="Sold" head="Product" :data="$best" />`,
      },
      after: "`pluck` uses the name as the key. Two products with the same name would become one bar, so add the size or colour to the name if that can happen.",
    },
    {
      h: "Common mistakes",
      list: [
        "**Sorting what has its own order.** Age groups and star ratings should stay in order. Add `:sort=\"false\"`.",
        "**A rainbow.** A different colour for each bar makes people look for a meaning that isn't there. Colour one bar, the one you're talking about.",
        "**Negative numbers.** They're drawn as zero here.",
      ],
    },
  ],
  "pie-chart": [
    {
      h: "When to use",
      p: ["A pie shows that parts make a whole, and that one part is most of it. It's weak at anything finer, because people judge angles badly. If 24% against 27% matters, use a [Bar chart](/components/bar-chart)."],
      table: {
        head: ["Your parts", "Use"],
        rows: [
          ["Two to five, one clearly bigger", "Plain pie"],
          ["Up to about ten, and the numbers matter", "`design=\"list\"`"],
          ["Close in size", "[Segmented bar](/components/segmented-bar)"],
          ["Answers where people could pick several", "Bar chart, since those go past 100%"],
        ],
      },
    },
    {
      h: "Grouping small parts",
      p: ["Six thin slices are hard to point at. Keep the top four and add up the rest:"],
      code: {
        title: "Laravel",
        code: `$counts = Order::selectRaw('payment, count(*) as orders')
    ->groupBy('payment')
    ->orderByDesc('orders')
    ->pluck('orders', 'payment');

$parts = $counts->take(4);
if ($counts->count() > 4) {
    $parts->put('Other', $counts->skip(4)->sum());
}

{{-- Blade --}}
<x-pt.pie-chart title="Orders by payment" name="Orders" :sort="false" :data="$parts" />`,
      },
      after: "`:sort=\"false\"` keeps Other at the end, where people look for it, even when it's larger than the slice before it.",
    },
  ],
  "segmented-bar": [
    {
      h: "When to use",
      p: ["Use it where a pie would take too much room: at the top of a report, inside a card, or in several rows that people compare. It needs no script, so it's there as soon as the page is."],
      after: "Keep the same order in every bar on the page. People then compare the first part of one with the first part of the next.",
    },
    {
      h: "Storage in use",
      code: {
        title: "Blade",
        code: `<x-pt.segmented-bar thin title="Storage" note="10 GB in your plan" suffix=" GB"
    :parts="['Photos' => 4.2, 'Invoices' => 1.1, 'Backups' => 0.9, 'Free' => 3.8]"
    :colors="['Free' => 'secondary']" />`,
      },
      after: "Shares come from the sum of the parts. To show how full something is, add what's left as a part of its own, as here.",
    },
    {
      h: "Good to know",
      list: [
        "Shares are rounded to whole numbers, so three equal parts read 33% each and add up to 99%.",
        "Amounts are shown as you pass them. Round long decimals first.",
        "One goal with one number needs a [Progress bar](/components/progress) instead.",
      ],
    },
  ],
  "meter-list": [
    {
      h: "When to use",
      p: ["Use it when each row has a target of its own. Penang may sell half as much as Kuala Lumpur and still be ahead, because its target is smaller. A [Bar chart](/components/bar-chart) would put Penang at the bottom."],
    },
    {
      h: "Branches and targets",
      p: ["Sort by how close each branch is, so the ones that need help are together at the end:"],
      code: {
        title: "Laravel",
        code: `$rows = Branch::where('target', '>', 0)->get()
    ->sortByDesc(fn ($branch) => $branch->sales / $branch->target)
    ->map(fn ($branch) => [
        'label' => $branch->name,
        'value' => $branch->sales,
        'of' => $branch->target,
    ]);

{{-- Blade --}}
<x-pt.meter-list title="Sales this month" prefix="RM " :rows="$rows" />`,
      },
      after: "A branch at 140% shows as 100%, the same as one that only got there. If going past the target matters, add the real figure to the `label`.",
    },
  ],
  sparkline: [
    {
      h: "When to use",
      p: ["A sparkline adds \"and it's been rising\" to a number. It has no scale and no dates, so it can never stand alone. If people will ask when something happened, give them a [Line chart](/components/line-chart)."],
    },
    {
      h: "One per product",
      p: ["Load all the numbers in one query and hand each row its own:"],
      code: {
        title: "Laravel",
        code: `$views = ProductView::where('day', '>=', today()->subDays(13))
    ->orderBy('day')
    ->get()
    ->groupBy('product_id');

{{-- Blade, in each row --}}
<td>{{ $product->views_total }}</td>
<td><x-pt.sparkline :values="$views->get($product->id, collect())->pluck('views')" /></td>`,
      },
    },
    {
      h: "Reading it right",
      list: [
        "Each line stretches from its own lowest number to its own highest. A move from 10 to 12 looks as steep as one from 100 to 900, so don't compare heights between rows.",
        "It needs two numbers or more. With one, nothing is drawn.",
        "The colour doesn't change when a line falls. Say good or bad in words, or with the change in a [Stat card](/components/stat).",
      ],
    },
  ],
};
