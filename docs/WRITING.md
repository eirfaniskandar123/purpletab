# Writing for LocalTab

How the text on the site should read: component pages, Theme Builder, tools, What's new. The tone is **plain and direct**, and the page structure follows shadcn/ui's docs.

Readers are developers who want to copy a component into a Bootstrap or Laravel page and move on. Every sentence should help them do that.

## The rules

### 1. One idea per sentence

Split long sentences. If a sentence has more than one comma-separated list, or runs past about 25 words, cut it in two.

> **Before:** A table for admin pages: search, filters, sorting, ticking rows for bulk actions, and pages, in one component. It reads your Laravel paginator, keeps everything in the address bar, and turns into cards on phones.
>
> **After:** A table for admin pages. People can search, filter, sort and act on many rows at once. It works with Laravel's paginator, and on phones each row becomes a card.

### 2. No colon chains

Don't write "Thing: a, b, c, d" to open a sentence. Say what the thing does in a sentence, or use a short list.

> **Before:** Data table: search, filter menus, sorting, ticking rows for bulk actions, rows per page and pages, in one component.
>
> **After:** The data table brings search, filters, sorting and bulk actions together in one component.

A colon is fine at the end of a line that introduces code or a list.

### 3. Lists for three or more things

When there are three or more items of the same kind, use a list. A long comma chain is hard to read.

> **Before:** ui.js 2.5.0: select all, the bulk bar's count, the column picker (remembered per table), menus that close by themselves and stay on screen, and rows per page without a button.
>
> **After:** ui.js 2.5.0 adds:
> - Select all, with a count of ticked rows
> - A column picker that remembers the choice
> - Menus that close on their own

### 4. Say what it does, not what it is

Describe an option by its effect. Put names in backticks.

> **Before:** `info` (boolean, default true): whether to show the info line.
>
> **After:** `info="false"` leaves out the "Showing 11 to 20 of 95" line, for when the table footer shows it instead.

### 5. Show code instead of describing it

If a code block shows it, don't repeat it in words. Introduce code with one short line ending in a colon, then add one to three sentences after it about anything the code doesn't make obvious.

> **Before:** To use the column picker, add data-column attributes to each heading with the column's key, and then add the x-pt.column-picker component, passing an array of keys and names.
>
> **After:** Give each heading a `data-column`, then list the columns people can hide:
>
> ```blade
> <th data-column="payment">Payment</th>
> …
> <x-pt.column-picker :columns="['payment' => 'Payment']" />
> ```
>
> The choice is remembered per table, so the page opens the same way next time.

### 6. Talk to the reader as "you"

Use "you" and imperatives ("Add", "Give", "Put"). Don't use "we", "I" or "let's". Say "people" for the reader's own users ("People can search…").

### 7. No filler

Cut sentences that don't help someone act:

- Reassurance: "Everything from earlier versions is unchanged." Say it once, on What's new, not in every release.
- Sales words: "powerful", "seamless", "beautiful", "simply", "just", "easily".
- Restating the heading in the first sentence.
- Words in brackets that could be their own sentence, or nothing at all.

### 8. Words to use

| Write | Not |
| --- | --- |
| tick, ticked | check, checked, select (for rows) |
| page address | URL, address bar, query string (outside code) |
| phone, tablet, desktop | mobile, small screen, viewport |
| colour | color (except in code: `color="primary"`) |
| ui.css, ui.js | the stylesheet, the script file |
| Blade component | Blade file (except "save the file") |
| needs ui.js | requires ui.js, ui.js must be loaded |

## Page structure

Every component page reads top to bottom like this. It follows shadcn/ui's docs.

1. **Title**: the component's name, nothing else: "Data table".
2. **Description**: one sentence, at most 15 words, saying what it's for. No list after a colon.
3. **Before you start**: ui.css (and ui.js if it's needed), one line each.
4. **Examples**: each with a short heading and **one sentence** about what this example shows. Then the preview and its code.
5. **When to use**: when it's the right choice, and which component to use when it isn't. A worked example and "Common mistakes" follow only when there's something real to say. The text is in `src/lib/component-guides`, and every claim comes from the component's own code.
6. **Options**: a table of attributes, each described by its effect (rule 4).
7. **Accessibility**: a short list. Each item starts with a bold phrase, followed by one sentence.
8. **Component files**: what to save, and where.

### Headings

- Sentence case: "Row selection", not "Row Selection".
- One to three words: "Sorting", "On a phone", "Bulk actions".
- No question headings, except in an FAQ.

### Example captions

One sentence that says what the example shows. A second sentence only for something you'd miss otherwise, like "Needs ui.js".

> **Before:** Search, the Status filter, sorting by a heading, ticking rows (the bar shows what to do with them), the ⋯ menu, rows per page and pages. Everything is in the address bar, so a filtered view is a link you can share. The ⋯ menu, column picker and select all need ui.js.
>
> **After:** Search, filter by status, or tick a few rows to see the bulk bar. Filters are kept in the page address, so a filtered view can be shared as a link.

The "needs ui.js" part goes in "Before you start" instead (step 3 above).

### Notes and warnings

Use a plain paragraph. Don't start it with "Note:". Use a coloured box only for something that breaks if it's ignored, like a missing ui.js or an old ui.css.

## Theme Builder and the tools

The same rules apply. Each step's text has:

- **A heading**: what the step is ("Colours").
- **One sentence**: what to do here ("Pick your brand colour.").
- **Hints**: under the control they're about, one sentence each.

## What's new

- Each release gets a heading, its version number and date, and a short list of what changed.
- Each item starts with what it is. Mark new items as **New**.
- Don't repeat "Everything earlier still works" in every release. The page intro says it once.

## Checking a page

Before you publish new text, check:

- [ ] Every sentence is under about 25 words.
- [ ] No sentence opens with "Thing: a, b, c".
- [ ] Every list of three or more is a real list.
- [ ] No "we", "I", "let's", "simply", "just", "powerful".
- [ ] The description is one sentence.
- [ ] Every example caption is one or two sentences.
