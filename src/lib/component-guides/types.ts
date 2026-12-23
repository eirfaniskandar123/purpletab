/** One section of a component's guide: "When to use", a worked example, "Common mistakes". */
export interface ComponentGuidePart {
  /** One to three words, in sentence case. */
  h: string;
  /** Paragraphs first. `[Tabs](/components/tabs)` becomes a link, **bold** and `code` work too. */
  p?: string[];
  table?: { head: string[]; rows: string[][] };
  list?: string[];
  code?: { title: string; code: string };
  /** A closing line under the table, list or code. */
  after?: string;
}

export type ComponentGuides = Record<string, ComponentGuidePart[]>;
