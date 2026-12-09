/**
 * The component library on the ui- layer. Each component is a Blade file (<x-pt.*>) plus the same
 * thing as plain HTML. Both only use ui- classes (and Bootstrap's grid, utilities and JavaScript),
 * so they follow whatever ui.css is on the page, the default one included.
 */

export type GroupId = "actions" | "forms" | "display" | "tables" | "charts" | "navigation" | "feedback" | "layout";

export const GROUPS: { id: GroupId; label: string }[] = [
  { id: "actions", label: "Actions" },
  { id: "forms", label: "Form inputs" },
  { id: "display", label: "Data display" },
  { id: "tables", label: "Table parts" },
  { id: "charts", label: "Charts" },
  { id: "navigation", label: "Navigation" },
  { id: "feedback", label: "Feedback" },
  { id: "layout", label: "Layout" },
];

export interface UiExample {
  /** Anchor on the page, e.g. "sizes". */
  id: string;
  title: string;
  /** One or two sentences. May contain <code> and <b>. */
  text: string;
  blade: string;
  html: string;
  /** What the preview shows, when it differs from the HTML to copy (e.g. a pop-up drawn open). */
  preview?: string;
  /** A preview that works by itself: the data table, on a screen or a phone. */
  demo?: "table" | "table-phone" | "tooltip";
  /** Lay the preview out as a column (full-width things like forms). */
  column?: boolean;
  /** Preview height to start with, before it fits its content. */
  minHeight?: number;
  /** The ui.css version that added it, when that's later than the component's. */
  since?: number;
}

export interface UiComponent {
  id: string;
  name: string;
  group: GroupId;
  /** Blade tag without brackets, e.g. "x-pt.button". */
  tag: string;
  /** What it is and when to use it. */
  lede: string;
  examples: UiExample[];
  /** [option, default, what it does] */
  options: [string, string, string][];
  /** Notes on keyboard and screen readers. */
  a11y: string[];
  /** resources/views/components/pt/{id}.blade.php */
  source: string;
  /** Other components this one uses, by id (their files are needed too). */
  uses?: string[];
  /** Icons the Blade file draws by itself (not given by the user), whose files are needed. */
  icons?: string[];
  /** The shortest way to use it, for the Usage section: a sentence and Blade code. */
  basic?: { text: string; code: string };
  /** A real page example with data from a controller (shown, never run). */
  usage?: string;
  /** The "Real data implementation" section: a page to try, with dummy rows in a PHP file. */
  realData?: {
    /** What the PHP does with the rows. May contain <code>. */
    text: string;
    files: { path: string; code: string }[];
    /** What those files draw, as an example preview. */
    preview: UiExample;
    /** How to move from dummy rows to real ones. May contain <code>. */
    next: string;
  };
  /** The feature number of the ui.css that added it (see versions.ts); none means 1 (2.0). */
  since?: number;
  /** Needs ui.js, the script for ui.css (select menu, colour field, charts). */
  script?: boolean;
}

/** "primary" → "Primary", "trash-2" → "Trash 2" */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");

/** Escape text for HTML attributes and content in examples. */
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
