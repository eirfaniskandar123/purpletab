import { svg } from "./icons";
import { esc, type UiComponent, type UiExample } from "./types";

/**
 * Charts. Line, column and bar charts are a <table data-ui-chart> that ui.js draws as a chart; the
 * table stays for screen readers, "Show as table" and pages without the script. The segmented bar
 * and the meter list are CSS only. The sparkline is drawn by ui.js too.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const nf = new Intl.NumberFormat("en-US");

interface ChartData {
  type: "line" | "column" | "bar" | "pie";
  /** Own colours by label: a pie's slices, or single bars and columns. */
  colors?: Record<string, string>;
  title: string;
  note?: string;
  /** What the labels are, for the table's first column ("Month"). */
  head: string;
  labels: string[];
  series: Record<string, number[]>;
  prefix?: string;
  suffix?: string;
  stacked?: boolean;
  /** A pie chart as a doughnut with a list beside it. */
  design?: "list";
  totalLabel?: string;
  /** A line of text under a name in that list. */
  notes?: Record<string, string>;
}

/** The HTML: a figure with the title, and the numbers in a table. */
export function chartHtml(c: ChartData): string {
  const names = Object.keys(c.series);
  const attrs = [`data-ui-chart="${c.type}"`, c.stacked && "data-stacked", c.design && `data-design="${c.design}"`, c.totalLabel && `data-total-label="${esc(c.totalLabel)}"`, c.prefix && `data-prefix="${esc(c.prefix)}"`, c.suffix && `data-suffix="${esc(c.suffix)}"`].filter(Boolean).join(" ");
  return [
    `<figure class="ui-chart">`,
    `  <figcaption class="ui-chart-title">`,
    `    ${esc(c.title)}`,
    c.note ? `    <small>${esc(c.note)}</small>` : null,
    `  </figcaption>`,
    `  <table class="ui-table" ${attrs}>`,
    `    <thead>`,
    `      <tr><th scope="col">${esc(c.head)}</th>${names.map((n) => `<th scope="col">${esc(n)}</th>`).join("")}</tr>`,
    `    </thead>`,
    `    <tbody>`,
    ...c.labels.map((l, j) => `      <tr><th scope="row"${attr("data-color", c.colors?.[l])}${attr("data-note", c.notes?.[l])}>${esc(l)}</th>${names.map((n) => `<td>${c.series[n][j]}</td>`).join("")}</tr>`),
    `    </tbody>`,
    `  </table>`,
    `</figure>`,
  ]
    .filter((x): x is string => x !== null)
    .join("\n");
}

const php = (a: (string | number)[]) => `[${a.map((v) => (typeof v === "number" ? v : `'${v.replace(/'/g, "\\'")}'`)).join(", ")}]`;
const attr = (k: string, v?: string) => (v ? ` ${k}="${esc(v)}"` : "");

function chartBlade(c: ChartData): string {
  const tag = `x-pt.${c.type}-chart`;
  const names = Object.keys(c.series);
  const top = `<${tag}${attr("title", c.title)}${attr("note", c.note)}${attr("design", c.design)}${attr("total-label", c.totalLabel)}${attr("prefix", c.prefix)}${attr("suffix", c.suffix)}${c.stacked ? " stacked" : ""}`;
  const colors = c.colors ? `\n    :colors="[${Object.entries(c.colors).map(([l, v]) => `'${l}' => '${v}'`).join(", ")}]"` : "";
  if (c.type === "bar" || c.type === "pie") {
    const notes = c.notes ? `\n    :notes="[\n${Object.entries(c.notes).map(([l, v]) => `        '${l}' => '${v}',`).join("\n")}\n    ]"` : "";
    return `${top}\n    :data="[\n${c.labels.map((l, j) => `        '${l.replace(/'/g, "\\'")}' => ${c.series[names[0]][j]},`).join("\n")}\n    ]"${colors}${notes} />`;
  }
  const series = names.length === 1 ? `    :series="['${names[0]}' => ${php(c.series[names[0]])}]"` : `    :series="[\n${names.map((n) => `        '${n}' => ${php(c.series[n])},`).join("\n")}\n    ]"`;
  return `${top}\n    :labels="${php(c.labels)}"\n${series}${colors} />`;
}

const example = (id: string, title: string, text: string, c: ChartData, minHeight = 380): UiExample => ({ id, title, text, column: true, minHeight, html: chartHtml(c), blade: chartBlade(c) });

/** Every chart splits a long list into pages. These are its settings in Blade, and what they write on the table. */
const PAGE_PROPS = "'paginate' => true, 'perPage' => 5, 'perPageOptions' => [5, 10, 20]";
const PAGE_ATTRS = `@if (! $paginate) data-paginate="false" @endif @if ($perPage != 5) data-per-page="{{ $perPage }}" @endif
        @if ($perPageOptions !== [5, 10, 20]) data-per-page-options="{{ implode(',', (array) $perPageOptions) }}" @endif`;
const PAGE_OPTIONS: [string, string, string][] = [
  ["paginate", "true", 'Splits a long chart into pages. <code>:paginate="false"</code> shows everything at once.'],
  ["per-page", "5", "How many rows a page has."],
  ["per-page-options", "[5, 10, 20]", 'The numbers visitors can pick under "Rows per page". <code>:per-page-options="[]"</code> hides that menu.'],
];

/** The Blade file behind line, column and bar charts: it writes the table, ui.js draws it. */
function chartSource(type: "line" | "column" | "bar"): string {
  const name = { line: "Line chart", column: "Column chart", bar: "Bar chart" }[type];
  const call =
    type === "bar"
      ? `<x-pt.bar-chart title="Best sellers" :data="['Batik shirt' => 182, 'Songket scarf' => 147]" />`
      : `<x-pt.${type}-chart title="Sales" :labels="$months" :series="['Sales' => $totals]" />`;
  const props =
    type === "bar"
      ? `@props(['title' => null, 'note' => null, 'data' => [], 'name' => 'Value', 'head' => '', 'sort' => true, 'color' => null, 'colors' => [], 'prefix' => null, 'suffix' => null, 'height' => null, ${PAGE_PROPS}])`
      : `@props(['title' => null, 'note' => null, 'labels' => [], 'series' => [], 'head' => '', 'colors' => []${type === "column" ? ", 'stacked' => false" : ""}, 'prefix' => null, 'suffix' => null, 'height' => null, ${PAGE_PROPS}])`;
  const prep =
    type === "bar"
      ? `@php
    $data = collect($data);
    if ($sort) {
        $data = $data->sortDesc();
    }
    $labels = $data->keys();
    $series = collect([$name => $data->values()]);
    $barColors = $colors;
    $colors = $color ? [$name => $color] : [];
@endphp`
      : `@php
    $labels = collect($labels)->values();
    $series = collect($series)->map(fn ($values) => collect($values)->values());
@endphp`;
  // Where a row looks up its own colour. A line has no bars to colour.
  const own = type === "bar" ? "$barColors[$label]" : "$colors[$label]";
  const rowAttr = type === "line" ? "" : ` @isset(${own}) data-color="{{ ${own} }}" @endisset`;
  return `{{-- ${name}: ${call}. Needs ui.js once per page. Docs: /components/${type}-chart --}}
${props}

${prep}

<figure {{ $attributes->class('ui-chart') }}>
    @if ($title)
        <figcaption class="ui-chart-title">
            {{ $title }}
            @if ($note)
                <small>{{ $note }}</small>
            @endif
        </figcaption>
    @endif
    <table class="ui-table" data-ui-chart="${type}"${type === "column" ? " @if ($stacked) data-stacked @endif" : ""}
        @if ($prefix) data-prefix="{{ $prefix }}" @endif @if ($suffix) data-suffix="{{ $suffix }}" @endif @if ($height) data-height="{{ $height }}" @endif
        ${PAGE_ATTRS}>
        <thead>
            <tr>
                <th scope="col">{{ $head }}</th>
                @foreach ($series as $name => $values)
                    <th scope="col" @isset($colors[$name]) data-color="{{ $colors[$name] }}" @endisset>{{ $name }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach ($labels as $i => $label)
                <tr>
                    <th scope="row"${rowAttr}>{{ $label }}</th>
                    @foreach ($series as $values)
                        <td>{{ $values->get($i) }}</td>
                    @endforeach
                </tr>
            @endforeach
        </tbody>
    </table>
</figure>
`;
}

const CHART_A11Y = [
  "<b>A real table.</b> The numbers stay in a table under the chart, out of sight, so screen readers read them instead of a picture.",
  "<b>Show as table.</b> This button swaps the chart for that table, for anyone who wants the exact numbers.",
  "<b>Keyboard.</b> Tab to the chart, then move through it with the arrow keys, Home and End. The tooltip follows, and the values are read out.",
  "<b>Not only colour.</b> Two or more series get a legend, so colour is never the only way to tell them apart.",
];
const PAGES_A11Y = "<b>Pages.</b> The page buttons and the Rows per page menu work from the keyboard. While the chart shows, screen readers still get the whole table.";

const CHART_OPTIONS = (type: "line" | "column"): [string, string, string][] => [
  ["title", "none", "The chart's name. It shows above the chart, and screen readers read it first."],
  ["note", "none", "Small text under the title, like the unit or the period."],
  ["labels", "required", type === "line" ? "The names along the bottom, like months or days." : "The names under the columns, like days or months."],
  ["series", "required", "One list of numbers per series, in the order of the labels: <code>['Online' => [...], 'In store' => [...]]</code>. One series is fine."],
  ...(type === "column" ? ([["stacked", "false", "Stacks the series, so the column's height is the total."]] as [string, string, string][]) : []),
  [
    "colors",
    "chart colours",
    "Another colour for a series: <code>['Online' => 'indigo']</code>, a theme colour or a hex code." +
      (type === "column" ? " With one series, you can also colour single columns by their label: <code>['Mar' => 'danger']</code>." : ""),
  ],
  ["prefix / suffix", "none", "Text around the numbers in tooltips and labels, like <code>RM </code> or <code> sold</code>."],
  ["head", "empty", "The heading of the label column in the table, like <code>Month</code>."],
  ["height", "260", "Height of the drawing, in pixels."],
  ...PAGE_OPTIONS,
];

const SALES: ChartData = {
  type: "line",
  title: "Sales",
  note: "RM, 2026",
  head: "Month",
  prefix: "RM ",
  labels: MONTHS,
  series: { Sales: [8200, 8500, 9400, 9700, 10700, 11500, 11300, 12200, 13400, 14000, 15400, 16800] },
};
const CHANNELS: ChartData = {
  type: "line",
  title: "Sales by channel",
  note: "RM, 2026",
  head: "Month",
  prefix: "RM ",
  labels: MONTHS,
  series: {
    Online: [3200, 3500, 3900, 4100, 4600, 5200, 5000, 5600, 6100, 6700, 7400, 8200],
    "In store": [4100, 3900, 4200, 4000, 4300, 4100, 3800, 3900, 4200, 4000, 4400, 4600],
    Marketplace: [900, 1100, 1300, 1600, 1800, 2200, 2500, 2600, 2700, 2800, 2900, 3000],
  },
};

export const LINE_CHART: UiComponent = {
  id: "line-chart",
  name: "Line chart",
  group: "charts",
  tag: "x-pt.line-chart",
  since: 3,
  script: true,
  lede: "Change over time, like sales by month, drawn from a plain table.",
  examples: [
    example("one", "One line", "One series uses your main colour, with a soft fill underneath. It needs no legend, because the title says what it is. The last value is labelled at the end of the line.", SALES),
    example("several", "Several lines", "Two or more series get the chart colours in order, a legend, and a label at the end of each line when there's room. The tooltip lists every series for that month. Keep it to four lines; split more into separate charts.", CHANNELS),
  ],
  options: CHART_OPTIONS("line"),
  a11y: [...CHART_A11Y, PAGES_A11Y],
  source: chartSource("line"),
};

export const COLUMN_CHART: UiComponent = {
  id: "column-chart",
  name: "Column chart",
  group: "charts",
  tag: "x-pt.column-chart",
  since: 3,
  script: true,
  lede: "Compare amounts by day, week or month, side by side or stacked.",
  examples: [
    example("grouped", "Side by side", "Each series gets its own column. Hover a day to see both weeks.", {
      type: "column",
      title: "Orders by day",
      note: "This week and last week",
      head: "Day",
      labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      series: { "This week": [42, 38, 45, 51, 63, 88, 74], "Last week": [39, 41, 40, 47, 58, 80, 77] },
    }),
    example("stacked", "Stacked", "<code>stacked</code> piles the series up, so the column's height is the total. A thin gap separates the parts, and the tooltip adds the total.", {
      type: "column",
      stacked: true,
      title: "Orders by channel",
      note: "July to December",
      head: "Month",
      labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      series: { Online: [180, 204, 226, 251, 290, 342], "In store": [150, 148, 160, 152, 170, 188], Marketplace: [64, 70, 81, 90, 102, 118] },
    }),
    example("negative", "Below zero", "Negative numbers hang below the zero line, like a month that lost money.", {
      type: "column",
      title: "Profit",
      note: "RM, first half of 2026",
      head: "Month",
      prefix: "RM ",
      labels: MONTHS.slice(0, 6),
      series: { Profit: [1200, 800, -400, 600, 1500, 2100] },
    }),
    example("colours", "Your own colours", "With one series, <code>colors</code> sets a colour for a column by its label, a theme colour or a hex code. The others keep your main colour. Here the loss and the best month stand out.", {
      type: "column",
      title: "Profit by month",
      note: "RM, first half of 2026",
      head: "Month",
      prefix: "RM ",
      labels: MONTHS.slice(0, 6),
      series: { Profit: [1200, 800, -400, 600, 1500, 2100] },
      colors: { Mar: "danger", Jun: "success" },
    }),
  ],
  options: CHART_OPTIONS("column"),
  a11y: [...CHART_A11Y, PAGES_A11Y],
  source: chartSource("column"),
};

export const BAR_CHART: UiComponent = {
  id: "bar-chart",
  name: "Bar chart",
  group: "charts",
  tag: "x-pt.bar-chart",
  since: 3,
  script: true,
  lede: "Horizontal bars that rank things, largest first, good for long names.",
  examples: [
    example(
      "ranked",
      "Ranked",
      "Give <code>data</code> as a name and a number per bar, and Blade puts the largest first. <code>:sort=\"false\"</code> keeps your order. The bars share one colour, because they're the same kind of thing.",
      {
        type: "bar",
        title: "Best sellers this month",
        note: "Units sold",
        head: "Product",
        suffix: " sold",
        labels: ["Batik shirt", "Songket scarf", "Rattan basket", "Kopi beans, 1 kg", "Pewter mug"],
        series: { Sold: [182, 147, 121, 96, 74] },
      },
      300,
    ),
    {
      ...example(
        "pages",
        "A long list, in pages",
        'More than five bars come in pages, so the chart stays the same height. Every page uses the same scale. Visitors can pick 5, 10 or 20 rows, and <code>:paginate="false"</code> shows them all.',
        {
          type: "bar",
          title: "Units sold by product",
          note: "This year",
          head: "Product",
          suffix: " sold",
          labels: ["Batik shirt", "Songket scarf", "Rattan basket", "Kopi beans, 1 kg", "Pewter mug", "Wau kite", "Tote bag", "Sambal, 3 jars", "Woven mat", "Keychain", "Notebook", "Postcard set"],
          series: { Sold: [1820, 1470, 1210, 960, 740, 520, 480, 390, 310, 260, 180, 90] },
        },
        360,
      ),
      since: 13,
    },
    example(
      "colours",
      "A colour for each bar",
      "<code>colors</code> sets a colour for a bar by its name, a theme colour or a hex code. Use it when the colour means something, like a status. A bar you leave out keeps the main colour.",
      {
        type: "bar",
        title: "Orders by status",
        note: "This month",
        head: "Status",
        labels: ["Paid", "Pending", "Refunded", "Overdue"],
        series: { Orders: [182, 61, 34, 28] },
        colors: { Paid: "success", Pending: "warning", Refunded: "#8b5cf6", Overdue: "danger" },
      },
      260,
    ),
  ],
  options: [
    ["title", "none", "The chart's name. It shows above the chart, and screen readers read it first."],
    ["note", "none", "Small text under the title, like the unit."],
    ["data", "required", "A name and a number per bar: <code>['Batik shirt' => 182, ...]</code>. Use positive numbers."],
    ["sort", "true", 'Puts the largest first. <code>:sort="false"</code> keeps your order, for things like age groups.'],
    ["name", "Value", "What the numbers are, for the tooltip and the table, like <code>Sold</code>."],
    ["color", "primary", "Another colour for all the bars: a theme colour or a hex code."],
    ["colors", "none", "A colour for single bars, by name: <code>['Paid' => 'success', 'Refunded' => '#8b5cf6']</code>. The others use <code>color</code>."],
    ["prefix / suffix", "none", "Text around the numbers, like <code>RM </code> or <code> sold</code>."],
    ["head", "empty", "The heading of the name column in the table, like <code>Product</code>."],
    ["height", "36 per bar", "Height of the drawing, in pixels."],
    ...PAGE_OPTIONS,
  ],
  a11y: [...CHART_A11Y.slice(0, 3), PAGES_A11Y],
  source: chartSource("bar"),
};

/* ---------- Pie chart (ui.js) ---------- */

const pie = (title: string, rest: Partial<ChartData>, parts: [string, number][], name: string, head: string): ChartData => ({
  type: "pie",
  title,
  head,
  labels: parts.map(([l]) => l),
  series: { [name]: parts.map(([, v]) => v) },
  ...rest,
});

const PIE_SOURCE = `{{-- Pie chart: <x-pt.pie-chart title="Orders" :data="['Online' => 590, 'In store' => 398]" />. Needs ui.js once per page. Docs: /components/pie-chart --}}
@props(['title' => null, 'note' => null, 'data' => [], 'name' => 'Value', 'head' => '', 'sort' => true, 'colors' => [], 'prefix' => null, 'suffix' => null, 'height' => null,
    'design' => null, 'notes' => [], 'totalLabel' => null, ${PAGE_PROPS}])

@php
    $data = collect($data);
    if ($sort) {
        $data = $data->sortDesc();
    }
@endphp

<figure {{ $attributes->class('ui-chart') }}>
    @if ($title)
        <figcaption class="ui-chart-title">
            {{ $title }}
            @if ($note)
                <small>{{ $note }}</small>
            @endif
        </figcaption>
    @endif
    <table class="ui-table" data-ui-chart="pie"
        @if ($design === 'list') data-design="list" @endif @if ($totalLabel) data-total-label="{{ $totalLabel }}" @endif
        @if ($prefix) data-prefix="{{ $prefix }}" @endif @if ($suffix) data-suffix="{{ $suffix }}" @endif @if ($height) data-height="{{ $height }}" @endif
        ${PAGE_ATTRS}>
        <thead>
            <tr>
                <th scope="col">{{ $head }}</th>
                <th scope="col">{{ $name }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($data as $label => $value)
                <tr>
                    <th scope="row" @isset($colors[$label]) data-color="{{ $colors[$label] }}" @endisset @isset($notes[$label]) data-note="{{ $notes[$label] }}" @endisset>{{ $label }}</th>
                    <td>{{ $value }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</figure>
`;

export const PIE_CHART: UiComponent = {
  id: "pie-chart",
  name: "Pie chart",
  group: "charts",
  tag: "x-pt.pie-chart",
  since: 9,
  script: true,
  lede: "One whole split into a few parts, like orders by payment method.",
  examples: [
    example(
      "parts",
      "Parts of a whole",
      "Give <code>data</code> as a name and a number per slice. The largest comes first, clockwise from the top. Each wide slice has its share beside it, and the tooltip gives the amount.",
      pie("Orders by payment method", { note: "November" }, [["FPX", 540], ["Card", 372], ["E-wallet", 258], ["Cash", 114]], "Orders", "Method"),
    ),
    example(
      "colours",
      "Your own colours",
      "<code>colors</code> sets a colour for a slice, so a status keeps the same colour everywhere.",
      pie("Invoices", { note: "This month", colors: { Paid: "success", Pending: "warning", Overdue: "danger" } }, [["Paid", 182], ["Pending", 61], ["Overdue", 28]], "Invoices", "Status"),
    ),
    {
      ...example(
        "list",
        "Doughnut with a list",
        '<code>design="list"</code> puts the total in the middle and every name beside it with its number. Point at a name or a slice and both light up. On a phone the list moves underneath.',
        pie(
          "Licences",
          { design: "list", totalLabel: "Licences", colors: { "Over a year left": "success", Expired: "danger", "Under 6 months": "warning", "Over 6 months": "info", "No end date": "#94a3b8" } },
          [["Over a year left", 94], ["Expired", 60], ["Under 6 months", 47], ["Over 6 months", 33], ["No end date", 1]],
          "Licences",
          "Time left",
        ),
        400,
      ),
      since: 13,
    },
    {
      ...example(
        "notes",
        "With a description under each name",
        "<code>notes</code> adds a line of text to a name, for what the number alone doesn't say.",
        pie(
          "Orders by delivery",
          { design: "list", totalLabel: "Orders", notes: { "Standard post": "Arrives in 3 to 5 working days", Courier: "Arrives the next working day", "Pick up in store": "Ready after 2 hours" } },
          [["Standard post", 202], ["Courier", 28], ["Pick up in store", 5]],
          "Orders",
          "Delivery",
        ),
        340,
      ),
      since: 13,
    },
    {
      ...example(
        "long",
        "A long list, in pages",
        "The doughnut shows every part; the list comes five at a time. Pointing at a slice turns the list to its page.",
        pie(
          "Staff by branch",
          { design: "list", totalLabel: "Staff" },
          [["Kuala Lumpur", 42], ["Johor Bahru", 35], ["George Town", 30], ["Ipoh", 25], ["Kuching", 22], ["Kota Kinabalu", 19], ["Melaka", 17], ["Shah Alam", 14], ["Seremban", 11], ["Kuantan", 9], ["Alor Setar", 7], ["Kangar", 4]],
          "Staff",
          "Branch",
        ),
        420,
      ),
      since: 13,
    },
  ],
  options: [
    ["title", "none", "The chart's name. It shows above the chart, and screen readers read it first."],
    ["note", "none", "Small text under the title, like the period."],
    ["data", "required", "A name and a number per slice: <code>['Online' => 590, 'In store' => 398]</code>. As a plain pie, keep it to six and put the rest in <code>Other</code>."],
    ["design", "pie", '<code>list</code> draws a doughnut with the names and numbers listed beside it.'],
    ["total-label", "Total", 'With <code>design="list"</code>: the words under the total in the middle, like <code>Orders</code>.'],
    ["notes", "none", "With <code>design=\"list\"</code>: a line of text under a name: <code>['Courier' => 'Arrives the next working day']</code>."],
    ["sort", "true", 'Puts the largest first. <code>:sort="false"</code> keeps your order.'],
    ["name", "Value", "What the numbers are, for the tooltip and the table, like <code>Orders</code>."],
    ["colors", "chart colours", "Another colour for a slice: <code>['Paid' => 'success']</code>, a theme colour or a hex code."],
    ["prefix / suffix", "none", "Text around the numbers, like <code>RM </code> or <code> sold</code>."],
    ["head", "empty", "The heading of the name column in the table, like <code>Method</code>."],
    ["height", "260", "Height of the plain pie, in pixels."],
    ...PAGE_OPTIONS,
  ],
  a11y: [...CHART_A11Y.slice(0, 3), "<b>Not only colour.</b> The legend, or the list, names every slice, and the table lists every number.", PAGES_A11Y],
  source: PIE_SOURCE,
};

/* ---------- Segmented bar (CSS only) ---------- */

interface SegData {
  title: string;
  note: string;
  parts: [string, number][];
  thin?: boolean;
  suffix?: string;
}

const share = (v: number, total: number) => `${Math.round((v / total) * 100)}%`;

function segHtml(s: SegData): string {
  const total = s.parts.reduce((a, p) => a + p[1], 0);
  const amount = (v: number) => `${nf.format(v)}${s.suffix ?? ""}`;
  const label = `${s.title}: ${s.parts.map(([n, v]) => `${n} ${share(v, total)}`).join(", ")}`;
  return [
    `<figure class="ui-chart">`,
    `  <figcaption class="ui-chart-title">`,
    `    ${esc(s.title)}`,
    `    <small>${esc(s.note)}</small>`,
    `  </figcaption>`,
    `  <div class="ui-seg${s.thin ? " ui-seg-thin" : ""}" role="img" aria-label="${esc(label)}">`,
    ...s.parts.map(([n, v]) => `    <span style="--v: ${+((v / total) * 100).toFixed(1)}" title="${esc(n)}: ${amount(v)} (${share(v, total)})">${s.thin ? "" : `<span>${share(v, total)}</span>`}</span>`),
    `  </div>`,
    ...(s.thin
      ? [`  <ul class="ui-seg-list">`, ...s.parts.map(([n, v]) => `    <li><span class="ui-chart-key"></span><span>${esc(n)}</span><span>${amount(v)}</span><span>${share(v, total)}</span></li>`), `  </ul>`]
      : [`  <ul class="ui-chart-legend">`, ...s.parts.map(([n]) => `    <li><span class="ui-chart-key"></span>${esc(n)}</li>`), `  </ul>`]),
    `</figure>`,
  ].join("\n");
}

const segBlade = (s: SegData) => `<x-pt.segmented-bar${attr("title", s.title)}${attr("note", s.note)}${s.thin ? " thin" : ""}${attr("suffix", s.suffix)} :parts="[\n${s.parts.map(([n, v]) => `    '${n}' => ${v},`).join("\n")}\n]" />`;

const ORDERS_FROM: SegData = { title: "Where orders came from", note: "1,284 orders in November", parts: [["Online", 590], ["In store", 398], ["Marketplace", 218], ["Other", 78]] };
const STORAGE: SegData = { title: "Storage used", note: "18.4 GB of 25 GB", thin: true, suffix: " GB", parts: [["Photos", 9.6], ["Videos", 5.1], ["Documents", 2.4], ["Other", 1.3]] };

export const SEGMENTED_BAR: UiComponent = {
  id: "segmented-bar",
  name: "Segmented bar",
  group: "charts",
  tag: "x-pt.segmented-bar",
  since: 3,
  lede: "One whole split into up to six parts, in a single bar.",
  examples: [
    { id: "tall", title: "With shares", text: "Use it instead of a pie chart when parts are close in size, because lengths are easier to compare than angles. Each part shows its share when it fits; a part too narrow leaves it out, but it's still in the tooltip and read out. The legend names the parts. CSS only, no script.", column: true, html: segHtml(ORDERS_FROM), blade: segBlade(ORDERS_FROM) },
    { id: "thin", title: "Thin, above a list", text: "<code>thin</code> draws a slim bar with no text, above a list of each part's amount and share.", column: true, html: segHtml(STORAGE), blade: segBlade(STORAGE) },
  ],
  options: [
    ["title", "none", "What's being split, shown above the bar."],
    ["note", "none", "Small text under the title, like the total."],
    ["parts", "required", "A name and an amount per part: <code>['Online' => 590, 'In store' => 398]</code>. Up to six; put the rest in <code>Other</code>."],
    ["thin", "false", "A slim bar with a list of amounts and shares under it."],
    ["colors", "chart colours", "Another colour for a part: <code>['Online' => 'indigo']</code>."],
    ["prefix / suffix", "none", "Text around the amounts, like <code>RM </code> or <code> GB</code>."],
  ],
  a11y: ['<b>One picture.</b> The bar has <code>role="img"</code> and a label that reads every part and its share.', "<b>Tooltip.</b> Hovering a part shows its name, amount and share.", "<b>Not only colour.</b> The legend or the list names the parts."],
  source: `{{-- Segmented bar: <x-pt.segmented-bar title="Orders" :parts="['Online' => 590, 'In store' => 398]" />. Docs: /components/segmented-bar --}}
@props(['title' => null, 'note' => null, 'parts' => [], 'thin' => false, 'colors' => [], 'prefix' => '', 'suffix' => ''])

@php
    $parts = collect($parts);
    $total = $parts->sum();
    $share = fn ($value) => ($total > 0 ? round($value / $total * 100) : 0) . '%';
    $colour = fn ($name) => isset($colors[$name]) ? '--c: ' . (str_starts_with($colors[$name], '#') ? $colors[$name] : 'var(--ui-' . $colors[$name] . ')') : '';
    $label = ($title ? $title . ': ' : '') . $parts->map(fn ($value, $name) => $name . ' ' . $share($value))->join(', ');
@endphp

<figure {{ $attributes->class('ui-chart') }}>
    @if ($title)
        <figcaption class="ui-chart-title">
            {{ $title }}
            @if ($note)
                <small>{{ $note }}</small>
            @endif
        </figcaption>
    @endif
    <div @class(['ui-seg', 'ui-seg-thin' => $thin]) role="img" aria-label="{{ $label }}">
        @foreach ($parts as $name => $value)
            <span style="--v: {{ $total > 0 ? round($value / $total * 100, 1) : 0 }}; {{ $colour($name) }}" title="{{ $name }}: {{ $prefix }}{{ $value }}{{ $suffix }} ({{ $share($value) }})">
                @unless ($thin)
                    <span>{{ $share($value) }}</span>
                @endunless
            </span>
        @endforeach
    </div>
    @if ($thin)
        <ul class="ui-seg-list">
            @foreach ($parts as $name => $value)
                <li><span class="ui-chart-key" style="{{ $colour($name) }}"></span><span>{{ $name }}</span><span>{{ $prefix }}{{ $value }}{{ $suffix }}</span><span>{{ $share($value) }}</span></li>
            @endforeach
        </ul>
    @else
        <ul class="ui-chart-legend">
            @foreach ($parts as $name => $value)
                <li><span class="ui-chart-key" style="{{ $colour($name) }}"></span>{{ $name }}</li>
            @endforeach
        </ul>
    @endif
</figure>
`,
};

/* ---------- Meter list (CSS only) ---------- */

const TARGETS: [string, number, number][] = [
  ["Kuala Lumpur", 42000, 50000],
  ["Johor Bahru", 31850, 35000],
  ["Penang", 26800, 40000],
  ["Kuching", 11400, 30000],
];

function metersHtml(rows: [string, number, number][], title: string, prefix: string): string {
  return [
    `<figure class="ui-chart">`,
    `  <figcaption class="ui-chart-title">${esc(title)}</figcaption>`,
    `  <ul class="ui-meters">`,
    ...rows.map(([n, v, of]) => {
      const p = Math.min(100, Math.round((v / of) * 100));
      const figure = `${p}% of ${prefix}${nf.format(of)}`;
      return `    <li>\n      <span>${esc(n)}</span>\n      <div class="ui-meter" role="meter" aria-label="${esc(n)}" aria-valuenow="${Math.min(v, of)}" aria-valuemin="0" aria-valuemax="${of}" aria-valuetext="${figure}" style="--v: ${p}%"><span></span></div>\n      <span class="ui-meter-figure"><b>${p}%</b> of ${prefix}${nf.format(of)}</span>\n    </li>`;
    }),
    `  </ul>`,
    `</figure>`,
  ].join("\n");
}

export const METER_LIST: UiComponent = {
  id: "meter-list",
  name: "Meter list",
  group: "charts",
  tag: "x-pt.meter-list",
  since: 3,
  lede: "Rows measured against their own target, like sales per branch.",
  examples: [
    {
      id: "targets",
      title: "Targets",
      text: "Each row has a name, a meter and the figure. The track is a light step of the same colour, so each row reads at a glance. On a phone the meter moves under the name. CSS only.",
      column: true,
      html: metersHtml(TARGETS, "Sales target, November", "RM "),
      blade: `<x-pt.meter-list title="Sales target, November" prefix="RM " :rows="[\n${TARGETS.map(([n, v, of]) => `    ['label' => '${n}', 'value' => ${v}, 'of' => ${of}],`).join("\n")}\n]" />`,
    },
  ],
  options: [
    ["title", "none", "What the rows measure."],
    ["rows", "required", "A name, the amount and its target per row: <code>[['label' => 'Penang', 'value' => 26800, 'of' => 40000], ...]</code>."],
    ["color", "primary", "Any colour, like <code>success</code>."],
    ["prefix / suffix", "none", "Text around the target, like <code>RM </code>."],
  ],
  a11y: ['<b>Meters.</b> Each has <code>role="meter"</code> with its value, so screen readers read "Penang, 67% of RM 40,000".'],
  source: `{{-- Meter list: <x-pt.meter-list :rows="[['label' => 'Penang', 'value' => 26800, 'of' => 40000]]" />. Docs: /components/meter-list --}}
@props(['title' => null, 'rows' => [], 'color' => 'primary', 'prefix' => '', 'suffix' => ''])

<figure {{ $attributes->class('ui-chart') }}>
    @if ($title)
        <figcaption class="ui-chart-title">{{ $title }}</figcaption>
    @endif
    <ul class="ui-meters">
        @foreach ($rows as $row)
            @php
                $of = $row['of'] ?? 100;
                $value = max(0, min($of, $row['value'] ?? 0));
                $percent = $of > 0 ? round($value / $of * 100) : 0;
                $figure = $percent . '% of ' . $prefix . number_format($of) . $suffix;
            @endphp
            <li>
                <span>{{ $row['label'] }}</span>
                <div class="ui-meter" role="meter" aria-label="{{ $row['label'] }}" aria-valuenow="{{ $value }}" aria-valuemin="0" aria-valuemax="{{ $of }}" aria-valuetext="{{ $figure }}"
                    style="--v: {{ $percent }}%; {{ $color !== 'primary' ? '--c: ' . (str_starts_with($color, '#') ? $color : 'var(--ui-' . $color . ')') : '' }}"><span></span></div>
                <span class="ui-meter-figure"><b>{{ $percent }}%</b> of {{ $prefix }}{{ number_format($of) }}{{ $suffix }}</span>
            </li>
        @endforeach
    </ul>
</figure>
`,
};

/* ---------- Sparkline (ui.js) ---------- */

const sparkLabel = (vals: number[], what: string) => `${what}, from ${nf.format(vals[0])} to ${nf.format(vals[vals.length - 1])}`;
const VISITS = [120, 132, 128, 150, 147, 160, 171, 165, 182, 190, 186, 204];

export const SPARKLINE: UiComponent = {
  id: "sparkline",
  // One example puts it in a stat with a rise.
  icons: ["trend-up"],
  name: "Sparkline",
  group: "charts",
  tag: "x-pt.sparkline",
  since: 3,
  script: true,
  lede: "A tiny trend line with no axis, beside the number it explains.",
  examples: [
    {
      id: "table",
      title: "In a table",
      text: "One per row, next to its number. The line is grey, and the last point is your main colour. For exact values, use a line chart.",
      column: true,
      html: `<table class="ui-table">\n  <thead>\n    <tr><th scope="col">Page</th><th scope="col">Visits today</th><th scope="col">Last 12 days</th></tr>\n  </thead>\n  <tbody>\n${[
        ["/shop", VISITS],
        ["/sale", [40, 38, 44, 61, 92, 140, 160, 151, 120, 96, 80, 70]],
        ["/about", [30, 28, 31, 29, 30, 33, 31, 30, 32, 29, 31, 30]],
      ]
        .map(([p, v]) => {
          const vals = v as number[];
          return `    <tr>\n      <td>${p}</td>\n      <td>${vals[vals.length - 1]}</td>\n      <td><span class="ui-sparkline" data-ui-sparkline="${vals.join(",")}" role="img" aria-label="${sparkLabel(vals, "Visits")}"></span></td>\n    </tr>`;
        })
        .join("\n")}\n  </tbody>\n</table>`,
      blade: `<table class="ui-table">
    <thead>
        <tr><th scope="col">Page</th><th scope="col">Visits today</th><th scope="col">Last 12 days</th></tr>
    </thead>
    <tbody>
        @foreach ($pages as $page)
            <tr>
                <td>{{ $page->path }}</td>
                <td>{{ $page->visits->last() }}</td>
                <td><x-pt.sparkline :values="$page->visits" :label="'Visits, from ' . $page->visits->first() . ' to ' . $page->visits->last()" /></td>
            </tr>
        @endforeach
    </tbody>
</table>`,
    },
    {
      id: "stat",
      title: "In stat cards",
      text: "The Stat card's <code>trend</code> option draws one across the bottom of the card.",
      html: `<div class="row g-3">\n${[
        ["Sales today", "RM 4,812", "+12%", [3100, 3400, 3300, 3900, 3700, 4100, 3800, 4200, 4400, 4300, 4600, 4812]],
        ["Visits", "204", "+18", VISITS],
      ]
        .map(([l, v, ch, t]) => {
          const vals = t as number[];
          return `  <div class="col-sm-6">\n    <div class="ui-card ui-fill">\n      <p class="ui-stat-label">${l}</p>\n      <p class="ui-stat-value">${v}</p>\n      <p class="ui-help"><span class="ui-stat-change">${svg("trend-up")}${ch}</span> vs yesterday</p>\n      <span class="ui-sparkline ui-sparkline-wide" data-ui-sparkline="${vals.join(",")}" role="img" aria-label="${sparkLabel(vals, "Last 12 days")}"></span>\n    </div>\n  </div>`;
        })
        .join("\n")}\n</div>`,
      blade: `<div class="row g-3">\n    <div class="col-sm-6"><x-pt.stat label="Sales today" value="RM 4,812" change="+12%" hint="vs yesterday" :trend="$salesByDay" /></div>\n    <div class="col-sm-6"><x-pt.stat label="Visits" value="204" change="+18" hint="vs yesterday" :trend="$visitsByDay" /></div>\n</div>`,
    },
  ],
  options: [
    ["values", "required", "The numbers, oldest first, as an array or a collection."],
    ["label", "a summary", 'What screen readers hear, like "Visits, from 120 to 204". It defaults to "Trend from 120 to 204".'],
    ["color", "muted", "The line's colour: a theme colour or a hex code."],
    ["wide", "false", "Fills the width, like across the bottom of a card."],
  ],
  a11y: ['<b>Label.</b> It has <code>role="img"</code> and a label with where the line starts and ends. Put the exact number beside it, as in the examples.'],
  source: `{{-- Sparkline: <x-pt.sparkline :values="[3, 5, 4, 8]" />. Needs ui.js once per page. Docs: /components/sparkline --}}
@props(['values' => [], 'label' => null, 'color' => null, 'wide' => false])

@php $values = collect($values)->values(); @endphp

<span {{ $attributes->class(['ui-sparkline', 'ui-sparkline-wide' => $wide]) }} data-ui-sparkline="{{ $values->join(',') }}" @if ($color) data-color="{{ $color }}" @endif
    role="img" aria-label="{{ $label ?? 'Trend from ' . $values->first() . ' to ' . $values->last() }}"></span>
`,
};

/* ---------- Example files: dummy rows, from the route to the chart ---------- */

type Row = Record<string, string | number | number[]>;

const phpValue = (v: Row[string]) => (Array.isArray(v) ? `[${v.join(", ")}]` : typeof v === "number" ? String(v) : `'${v}'`);
const phpRows = (rows: Row[]) => rows.map((r) => `        [${Object.entries(r).map(([k, v]) => `'${k}' => ${phpValue(v)}`).join(", ")}],`).join("\n");

/** Rows added up by one column, in the order each name first appears. */
const sumBy = (rows: Row[], key: string, value?: string): [string, number][] =>
  Object.entries(rows.reduce<Record<string, number>>((all, r) => ({ ...all, [String(r[key])]: Math.round(((all[String(r[key])] ?? 0) + (value ? Number(r[value]) : 1)) * 100) / 100 }), {}));
const largestFirst = (parts: [string, number][]) => [...parts].sort((a, b) => b[1] - a[1]);

/**
 * A chart's example file: a route holding dummy rows, then the view that draws them. The preview is
 * built from the same rows, so it shows what the PHP draws.
 */
function dummyExample(c: UiComponent, d: { name: string; rows: Row[]; shape?: string; pass: string; view: string; html: string; minHeight?: number }) {
  c.usageLabel = "Route with dummy data";
  c.usage = `// routes/web.php
Route::get('/${c.id}-demo', function () {
    // Dummy rows. When it works, get them from your database instead.
    $${d.name} = [
${phpRows(d.rows)}
    ];
${d.shape ? `\n${d.shape}\n` : ""}
    return view('${c.id}-demo', ${d.pass});
});

{{-- resources/views/${c.id}-demo.blade.php, inside your layout --}}
${d.view}`;
  c.usagePreview = { html: d.html, minHeight: d.minHeight ?? 340 };
}

const column = (rows: Row[], key: string) => rows.map((r) => r[key] as number);
const names = (rows: Row[], key: string) => rows.map((r) => String(r[key]));

const monthly: Row[] = [8200, 8500, 9400, 9700, 10700, 11500].map((total, i) => ({ month: MONTHS[i], total }));
dummyExample(LINE_CHART, {
  name: "sales",
  rows: monthly,
  pass: `[
        'months' => collect($sales)->pluck('month'),
        'totals' => collect($sales)->pluck('total'),
    ]`,
  view: `<x-pt.line-chart title="Sales" note="RM, first half of the year" prefix="RM " head="Month"
    :labels="$months" :series="['Sales' => $totals]" />`,
  html: chartHtml({ type: "line", title: "Sales", note: "RM, first half of the year", prefix: "RM ", head: "Month", labels: names(monthly, "month"), series: { Sales: column(monthly, "total") } }),
});

const daily: Row[] = [
  { day: "Mon", this_week: 42, last_week: 39 },
  { day: "Tue", this_week: 38, last_week: 41 },
  { day: "Wed", this_week: 45, last_week: 40 },
  { day: "Thu", this_week: 51, last_week: 47 },
  { day: "Fri", this_week: 63, last_week: 58 },
];
dummyExample(COLUMN_CHART, {
  name: "days",
  rows: daily,
  pass: `[
        'labels' => collect($days)->pluck('day'),
        'thisWeek' => collect($days)->pluck('this_week'),
        'lastWeek' => collect($days)->pluck('last_week'),
    ]`,
  view: `<x-pt.column-chart title="Orders by day" head="Day" :labels="$labels"
    :series="['This week' => $thisWeek, 'Last week' => $lastWeek]" />`,
  html: chartHtml({ type: "column", title: "Orders by day", head: "Day", labels: names(daily, "day"), series: { "This week": column(daily, "this_week"), "Last week": column(daily, "last_week") } }),
});

const items: Row[] = [
  { product: "Batik shirt", quantity: 4 },
  { product: "Songket scarf", quantity: 2 },
  { product: "Rattan basket", quantity: 1 },
  { product: "Batik shirt", quantity: 3 },
  { product: "Pewter mug", quantity: 2 },
  { product: "Songket scarf", quantity: 3 },
  { product: "Batik shirt", quantity: 1 },
];
const sold = largestFirst(sumBy(items, "product", "quantity"));
dummyExample(BAR_CHART, {
  name: "items",
  rows: items,
  shape: `    // One number per product: ['Batik shirt' => 8, 'Songket scarf' => 5, ...]
    $sold = collect($items)
        ->groupBy('product')
        ->map(fn ($rows) => $rows->sum('quantity'));`,
  pass: `['sold' => $sold]`,
  view: `<x-pt.bar-chart title="Best sellers" suffix=" sold" head="Product" name="Sold" :data="$sold" />`,
  html: chartHtml({ type: "bar", title: "Best sellers", suffix: " sold", head: "Product", labels: sold.map(([n]) => n), series: { Sold: sold.map(([, v]) => v) } }),
  minHeight: 260,
});

const orders: Row[] = [
  { channel: "Online", total: 248 },
  { channel: "In store", total: 96.5 },
  { channel: "Online", total: 412.9 },
  { channel: "Marketplace", total: 158 },
  { channel: "Online", total: 129 },
  { channel: "In store", total: 164.5 },
];
const byChannel = largestFirst(sumBy(orders, "channel", "total"));
dummyExample(PIE_CHART, {
  name: "orders",
  rows: orders,
  shape: `    // One number per channel: ['Online' => 789.9, 'In store' => 261, ...]
    $sales = collect($orders)
        ->groupBy('channel')
        ->map(fn ($rows) => round($rows->sum('total'), 2));`,
  pass: `['sales' => $sales]`,
  view: `<x-pt.pie-chart title="Sales by channel" prefix="RM " head="Channel" name="Sales" :data="$sales" />`,
  html: chartHtml(pie("Sales by channel", { prefix: "RM " }, byChannel, "Sales", "Channel")),
});

const sources: Row[] = ["Online", "In store", "Online", "Marketplace", "Online", "In store", "Online", "Other", "Marketplace", "Online"].map((source, i) => ({ id: 1001 + i, source }));
dummyExample(SEGMENTED_BAR, {
  name: "orders",
  rows: sources,
  shape: `    // How many from each: ['Online' => 5, 'In store' => 2, ...]
    $parts = collect($orders)->countBy('source');`,
  pass: `['parts' => $parts]`,
  view: `<x-pt.segmented-bar title="Where orders came from" note="Last 10 orders" :parts="$parts" />`,
  html: segHtml({ title: "Where orders came from", note: "Last 10 orders", parts: sumBy(sources, "source") }),
  minHeight: 140,
});

const branches: Row[] = [
  { branch: "Kuala Lumpur", sales: 42000, target: 50000 },
  { branch: "Johor Bahru", sales: 31850, target: 35000 },
  { branch: "Penang", sales: 26800, target: 40000 },
];
dummyExample(METER_LIST, {
  name: "branches",
  rows: branches,
  shape: `    $rows = collect($branches)->map(fn ($branch) => [
        'label' => $branch['branch'],
        'value' => $branch['sales'],
        'of' => $branch['target'],
    ]);`,
  pass: `['rows' => $rows]`,
  view: `<x-pt.meter-list title="Sales target" prefix="RM " :rows="$rows" />`,
  html: metersHtml(branches.map((b) => [String(b.branch), Number(b.sales), Number(b.target)]), "Sales target", "RM "),
  minHeight: 180,
});

const visited: Row[] = [
  { path: "/shop", visits: [120, 132, 128, 150, 147, 171, 204] },
  { path: "/sale", visits: [40, 38, 61, 92, 140, 96, 70] },
  { path: "/about", visits: [30, 28, 31, 29, 33, 30, 31] },
];
dummyExample(SPARKLINE, {
  name: "pages",
  rows: visited,
  pass: `['pages' => $pages]`,
  view: `<table class="ui-table">
    <thead>
        <tr><th scope="col">Page</th><th scope="col">Visits today</th><th scope="col">Last 7 days</th></tr>
    </thead>
    <tbody>
        @foreach ($pages as $page)
            <tr>
                <td>{{ $page['path'] }}</td>
                <td>{{ end($page['visits']) }}</td>
                <td><x-pt.sparkline :values="$page['visits']" /></td>
            </tr>
        @endforeach
    </tbody>
</table>`,
  html: `<table class="ui-table">\n  <thead>\n    <tr><th scope="col">Page</th><th scope="col">Visits today</th><th scope="col">Last 7 days</th></tr>\n  </thead>\n  <tbody>\n${visited
    .map((p) => {
      const v = p.visits as number[];
      return `    <tr><td>${p.path}</td><td>${v[v.length - 1]}</td><td><span class="ui-sparkline" data-ui-sparkline="${v.join(",")}" role="img" aria-label="Trend from ${v[0]} to ${v[v.length - 1]}"></span></td></tr>`;
    })
    .join("\n")}\n  </tbody>\n</table>`,
  minHeight: 200,
});
