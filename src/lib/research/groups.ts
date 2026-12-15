/** A random number from 0 up to (not including) 1. */
export type Rand = () => number;

/** Fair random numbers from the browser's crypto source, not Math.random. */
export const cryptoRand: Rand = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
};

/** One name a line. A single line with commas (or semicolons, or tabs) is split on those instead. */
export function parseNames(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/).map((l) => l.trim()).filter(Boolean);
  const list = lines.length === 1 && /[,;\t]/.test(lines[0]) ? lines[0].split(/[,;\t]/) : lines;
  return list.map((n) => n.trim()).filter(Boolean);
}

/** Fisher–Yates: every order is equally likely. Returns a new array. */
export function shuffle<T>(items: T[], rand: Rand = cryptoRand): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type SplitBy = "groups" | "size";

/** How many groups, so that sizes differ by one at most. "size" makes as few groups as needed so none is bigger than n. */
export function groupCount(people: number, by: SplitBy, n: number): number {
  if (people <= 0 || n <= 0) return 0;
  return by === "groups" ? Math.min(Math.floor(n), people) : Math.ceil(people / Math.floor(n));
}

/** Shuffles the names and deals them into groups like cards, so sizes differ by one at most. */
export function makeGroups(names: string[], by: SplitBy, n: number, rand: Rand = cryptoRand): string[][] {
  const k = groupCount(names.length, by, n);
  if (!k) return [];
  const groups: string[][] = Array.from({ length: k }, () => []);
  shuffle(names, rand).forEach((name, i) => groups[i % k].push(name));
  return groups;
}

/** Groups as CSV: one row a person, with the group number. Quotes names that need it. */
export function groupsToCsv(groups: string[][]): string {
  const q = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return ["Group,Name", ...groups.flatMap((g, i) => g.map((n) => `${i + 1},${q(n)}`))].join("\r\n") + "\r\n";
}

/** Groups as plain text for pasting into a chat or a document. */
export function groupsToText(groups: string[][]): string {
  return groups.map((g, i) => `Group ${i + 1}\n${g.map((n) => `- ${n}`).join("\n")}`).join("\n\n");
}
