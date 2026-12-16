import { ARIA, ERROR, FIELD_END, FIELD_PHP, HELP, fieldHtml, stack } from "./forms";
import type { UiComponent } from "./types";

const dateInput = (o: { id: string; value?: string; min?: string; max?: string; invalid?: boolean }) => (aria: string) =>
  `<input type="date" id="${o.id}" name="${o.id}" value="${o.value ?? ""}"${o.min ? ` min="${o.min}"` : ""}${o.max ? ` max="${o.max}"` : ""} class="ui-input${o.invalid ? " is-invalid" : ""}" data-ui-date${aria}>`;

export const DATE_PICKER: UiComponent = {
  id: "date-picker",
  name: "Date picker",
  group: "forms",
  tag: "x-pt.date-picker",
  since: 14,
  script: true,
  lede: "Pick a day, or a range of days, from a calendar in your theme.",
  examples: [
    {
      id: "basic",
      title: "Basic",
      text: "It's a date field underneath, so the form sends a date like <code>2026-12-18</code>, and <code>old()</code> and validation work as before. Without ui.js it's the browser's own date field.",
      column: true,
      minHeight: 440,
      blade: `<x-pt.date-picker name="due_date" label="Due date" value="2026-12-18" />`,
      html: stack(fieldHtml({ id: "due_date", label: "Due date", control: dateInput({ id: "due_date", value: "2026-12-18" }) })),
    },
    {
      id: "range",
      title: "A range",
      text: "<code>range</code> picks a first and a last day in one calendar: click one, then the other. It sends two fields, <code>name</code> and <code>end-name</code>. Wide screens show two months.",
      column: true,
      minHeight: 460,
      blade: `<x-pt.date-picker range label="Stay"\n    name="check_in" end-name="check_out"\n    value="2026-12-18" end-value="2026-12-21" />`,
      html: stack(
        fieldHtml({
          id: "check_in",
          label: "Stay",
          control: (aria) =>
            [
              '<div class="ui-date-range" data-ui-date-range>',
              `    <input type="date" id="check_in" name="check_in" value="2026-12-18" class="ui-input" aria-label="Stay, first day"${aria}>`,
              '    <input type="date" name="check_out" value="2026-12-21" class="ui-input" aria-label="Stay, last day">',
              "  </div>",
            ].join("\n"),
        }),
      ),
    },
    {
      id: "limits",
      title: "Earliest and latest",
      text: "<code>min</code> and <code>max</code> grey out the days before and after, and Today too when it's outside them. Give them dates, or Carbon dates in Blade.",
      column: true,
      minHeight: 440,
      blade: `<x-pt.date-picker name="delivery" label="Delivery day"\n    :min="now()->addDay()" :max="now()->addDays(30)" />`,
      html: stack(fieldHtml({ id: "delivery", label: "Delivery day", help: "From tomorrow, up to 30 days ahead.", control: dateInput({ id: "delivery", min: "2026-12-17", max: "2027-01-15" }) })),
    },
    {
      id: "error",
      title: "With an error",
      text: "Errors show under it, as on every field, and the old date comes back.",
      column: true,
      minHeight: 420,
      blade: `<x-pt.date-picker name="start_date" label="Start date" error="Pick a start date." />`,
      html: stack(fieldHtml({ id: "start_date", label: "Start date", error: "Pick a start date.", control: dateInput({ id: "start_date", invalid: true }) })),
    },
  ],
  options: [
    ["name", "required", "The field name. The form sends the date as <code>YYYY-MM-DD</code>."],
    ["label", "none", "Text above the field."],
    ["value", "none", "The date to start with: a string or a Carbon date."],
    ["range", "false", "Pick a first and a last day. Needs <code>end-name</code>."],
    ["end-name", "none", "The field name for the last day of a range."],
    ["end-value", "none", "The last day to start with."],
    ["min", "none", "The earliest day that can be picked."],
    ["max", "none", "The latest day that can be picked."],
    ["placeholder", "Pick a date", "Shows until a date is picked."],
    HELP,
    ERROR,
  ],
  a11y: [
    "<b>Screen readers.</b> The button says the field's label and the chosen date. The calendar is a <code>grid</code> of buttons, each read as a full date, and today is marked with <code>aria-current</code>.",
    "<b>Keyboard.</b> Arrow keys move by a day or a week, Page Up and Page Down by a month, and with Shift by a year. Home and End go to the ends of the week. Enter picks, and Esc closes and gives focus back.",
    "<b>The real inputs.</b> They stay in the page for the form, hidden from screen readers so they aren't read twice. Without ui.js they're the browser's own date fields.",
  ],
  source: `{{-- Date picker: <x-pt.date-picker name="due_date" label="Due date" />, or a range with range and end-name. Needs ui.js once per page. Docs: /components/date-picker --}}
@props(['name', 'label' => null, 'value' => null, 'range' => false, 'endName' => null, 'endValue' => null, 'min' => null, 'max' => null, 'placeholder' => null, 'help' => null, 'error' => null])

${FIELD_PHP}

@php
    // A string or a Carbon date, as YYYY-MM-DD.
    $day = fn ($v) => $v instanceof \\DateTimeInterface ? $v->format('Y-m-d') : ($v ? substr((string) $v, 0, 10) : '');
    $endKey = $endName ? rtrim(str_replace(['[]', '[', ']'], ['', '.', ''], $endName), '.') : null;
    $first = $day(old($key, $value));
    $last = $endKey ? $day(old($endKey, $endValue)) : '';
    $limits = array_filter(['min' => $day($min), 'max' => $day($max)]);
@endphp

<div class="ui-field">
    @if ($label)
        <label for="{{ $id }}" class="ui-label">{{ $label }}</label>
    @endif
    @if ($range)
        <div class="ui-date-range" data-ui-date-range>
            <input type="date" id="{{ $id }}" name="{{ $name }}" value="{{ $first }}" aria-label="{{ $label ? $label . ', first day' : 'First day' }}"
                @foreach ($limits as $limit => $limitValue) {{ $limit }}="{{ $limitValue }}" @endforeach
                @if ($placeholder) placeholder="{{ $placeholder }}" @endif
                ${ARIA}
                {{ $attributes->except('id')->class(['ui-input', 'is-invalid' => $message]) }}>
            <input type="date" name="{{ $endName }}" value="{{ $last }}" aria-label="{{ $label ? $label . ', last day' : 'Last day' }}"
                @foreach ($limits as $limit => $limitValue) {{ $limit }}="{{ $limitValue }}" @endforeach
                @class(['ui-input', 'is-invalid' => $message])>
        </div>
    @else
        <input type="date" id="{{ $id }}" name="{{ $name }}" value="{{ $first }}" data-ui-date
            @foreach ($limits as $limit => $limitValue) {{ $limit }}="{{ $limitValue }}" @endforeach
            @if ($placeholder) placeholder="{{ $placeholder }}" @endif
            ${ARIA}
            {{ $attributes->except('id')->class(['ui-input', 'is-invalid' => $message]) }}>
    @endif
${FIELD_END}
</div>
`,
};

const timeInput = (o: { id: string; value?: string; data?: string; invalid?: boolean }) => (aria: string) =>
  `<input type="time" id="${o.id}" name="${o.id}" value="${o.value ?? ""}" class="ui-input${o.invalid ? " is-invalid" : ""}" data-ui-time${o.data ?? ""}${aria}>`;

export const TIME_PICKER: UiComponent = {
  id: "time-picker",
  name: "Time picker",
  group: "forms",
  tag: "x-pt.time-picker",
  since: 14,
  script: true,
  lede: "Type a time, or set it with + and − counters, in your theme.",
  examples: [
    {
      id: "basic",
      title: "Basic",
      text: "Click the hour or minute and type, like 9 3 0, or open the counters with the arrow. It's a time field underneath, so the form sends <code>09:30</code> in 24-hour time, whatever the visitor sees.",
      column: true,
      minHeight: 300,
      blade: `<x-pt.time-picker name="starts_at" label="Starts at" value="09:30" />`,
      html: stack(fieldHtml({ id: "starts_at", label: "Starts at", control: timeInput({ id: "starts_at", value: "09:30" }) })),
    },
    {
      id: "times",
      title: "Quick times and steps",
      text: "<code>times</code> adds one-tap choices under the counters. <code>step</code> sets how far + and − move the minutes. The arrow keys always move by 1.",
      column: true,
      minHeight: 340,
      blade: `<x-pt.time-picker name="pickup" label="Pickup time" value="12:00" step="15"\n    :times="['09:00', '12:00', '15:00', '18:00']" />`,
      html: stack(fieldHtml({ id: "pickup", label: "Pickup time", control: timeInput({ id: "pickup", value: "12:00", data: ' data-step="15" data-times="09:00,12:00,15:00,18:00"' }) })),
    },
    {
      id: "clock",
      title: "12 or 24 hours",
      text: "The clock follows the visitor's language. <code>hour12</code> sets it yourself: <code>true</code> shows 2:30 PM, and <code>false</code> shows 14:30.",
      column: true,
      minHeight: 320,
      blade: `<x-pt.time-picker name="opens" label="Opens at" value="08:30" :hour12="true" />\n\n<x-pt.time-picker name="closes" label="Closes at" value="17:30" :hour12="false" />`,
      html: stack(
        fieldHtml({ id: "opens", label: "Opens at", control: timeInput({ id: "opens", value: "08:30", data: ' data-hour12="true"' }) }),
        fieldHtml({ id: "closes", label: "Closes at", control: timeInput({ id: "closes", value: "17:30", data: ' data-hour12="false"' }) }),
      ),
    },
    {
      id: "open-on-click",
      title: "Open on click",
      text: "<code>open-on-click</code> opens the counters with a click anywhere on the field, not only on the arrow. Typing still works.",
      column: true,
      minHeight: 300,
      blade: `<x-pt.time-picker name="alarm" label="Alarm" value="07:00" open-on-click />`,
      html: stack(fieldHtml({ id: "alarm", label: "Alarm", control: timeInput({ id: "alarm", value: "07:00", data: ' data-open="click"' }) })),
    },
    {
      id: "with-date",
      title: "With a date",
      text: "Put a date picker and a time picker side by side for a moment in time. Each sends its own field.",
      column: true,
      minHeight: 440,
      blade: `<div class="row g-3">\n    <div class="col-sm-7">\n        <x-pt.date-picker name="meeting_date" label="Date" value="2026-12-18" />\n    </div>\n    <div class="col-sm-5">\n        <x-pt.time-picker name="meeting_time" label="Time" value="14:30" />\n    </div>\n</div>`,
      html: [
        '<div class="row g-3" style="max-width: 32rem">',
        '  <div class="col-sm-7">',
        fieldHtml({ id: "meeting_date", label: "Date", control: dateInput({ id: "meeting_date", value: "2026-12-18" }) }).replace(/^/gm, "    "),
        "  </div>",
        '  <div class="col-sm-5">',
        fieldHtml({ id: "meeting_time", label: "Time", control: timeInput({ id: "meeting_time", value: "14:30" }) }).replace(/^/gm, "    "),
        "  </div>",
        "</div>",
      ].join("\n"),
    },
    {
      id: "error",
      title: "With an error",
      text: "Errors show under it, as on every field, and the old time comes back.",
      column: true,
      minHeight: 280,
      blade: `<x-pt.time-picker name="ends_at" label="Ends at" value="08:00" error="The end must be after the start." />`,
      html: stack(fieldHtml({ id: "ends_at", label: "Ends at", error: "The end must be after the start.", control: timeInput({ id: "ends_at", value: "08:00", invalid: true }) })),
    },
  ],
  options: [
    ["name", "required", "The field name. The form sends the time as <code>HH:MM</code>, in 24 hours."],
    ["label", "none", "Text above the field."],
    ["value", "none", "The time to start with: <code>09:30</code> or a Carbon date."],
    ["step", "5", "How many minutes + and − move the minutes."],
    ["times", "[]", "Times offered as one-tap choices, like <code>['09:00', '12:00']</code>."],
    ["hour12", "the visitor's", "<code>true</code> for 2:30 PM, <code>false</code> for 14:30."],
    ["open-on-click", "false", "Open the counters with a click anywhere on the field."],
    HELP,
    ERROR,
  ],
  a11y: [
    "<b>Screen readers.</b> The hour, the minute and AM or PM are each a <code>spinbutton</code> with its value, in a group named by the label.",
    "<b>Keyboard.</b> Type the digits, or use up and down. Left and right move between the parts, and A or P sets AM or PM. In the counters, Enter or Esc closes them and gives focus back.",
    "<b>Phones.</b> Tapping the hour or minute brings up the number keyboard. Hold + or − to move fast.",
    "<b>The real input.</b> It stays in the page for the form, hidden from screen readers so it isn't read twice. Without ui.js it's the browser's own time field.",
  ],
  source: `{{-- Time picker: <x-pt.time-picker name="starts_at" label="Starts at" />. Needs ui.js once per page. Docs: /components/time-picker --}}
@props(['name', 'label' => null, 'value' => null, 'step' => 5, 'times' => [], 'hour12' => null, 'openOnClick' => false, 'help' => null, 'error' => null])

${FIELD_PHP}

@php
    // A string or a Carbon date, as HH:MM.
    $current = old($key, $value);
    $time = $current instanceof \\DateTimeInterface ? $current->format('H:i') : substr((string) $current, 0, 5);
@endphp

<div class="ui-field">
    @if ($label)
        <label for="{{ $id }}" class="ui-label">{{ $label }}</label>
    @endif
    <input type="time" id="{{ $id }}" name="{{ $name }}" value="{{ $time }}" data-ui-time
        @if ((int) $step !== 5) data-step="{{ (int) $step }}" @endif
        @if ($times) data-times="{{ implode(',', $times) }}" @endif
        @if ($hour12 !== null) data-hour12="{{ $hour12 ? 'true' : 'false' }}" @endif
        @if ($openOnClick) data-open="click" @endif
        ${ARIA}
        {{ $attributes->except('id')->class(['ui-input', 'is-invalid' => $message]) }}>
${FIELD_END}
</div>
`,
};
