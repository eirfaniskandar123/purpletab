/** Placeholder text: classic Latin or English-like words, the same each time for the same seed. */

const LATIN =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum praesent luctus vitae mauris porttitor viverra nunc pellentesque habitant morbi tristique senectus netus malesuada fames turpis egestas integer feugiat scelerisque varius quam lacus suspendisse faucibus interdum posuere".split(
    " ",
  );

const ENGLISH =
  "the river quiet morning garden window paper light carries under between simple careful bright small green city table walks over letters slowly people often found stone early house open water kitchen during evening north builds with thinking always around every market follows little warm story later station field yellow bicycle answer clear before music travels long a of and to near after".split(
    " ",
  );

export type LoremKind = "paragraphs" | "sentences" | "words";
export type LoremWords = "latin" | "english";
export type LoremFormat = "plain" | "html" | "markdown";

export interface LoremOptions {
  kind: LoremKind;
  count: number;
  words: LoremWords;
  start: boolean;
  seed: number;
}

const START = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";

function rng(seed: number) {
  let s = Math.max(1, Math.floor(seed) % 2147483647);
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** The text as paragraphs (one item for words or sentences). */
export function lorem(o: LoremOptions): string[] {
  const rnd = rng(o.seed);
  const list = o.words === "english" ? ENGLISH : LATIN;
  const word = () => list[Math.floor(rnd() * list.length)];
  const sentence = () => {
    const n = 6 + Math.floor(rnd() * 10);
    const w = Array.from({ length: n }, word);
    if (n > 8 && rnd() > 0.5) w[Math.floor(n / 2)] += ",";
    const s = w.join(" ");
    return s[0].toUpperCase() + s.slice(1) + ".";
  };
  const count = Math.max(1, Math.floor(o.count));
  if (o.kind === "words") {
    const w = Array.from({ length: count }, word);
    if (o.start) "lorem ipsum dolor sit amet".split(" ").forEach((x, i) => i < count && (w[i] = x));
    const s = w.join(" ");
    return [s[0].toUpperCase() + s.slice(1)];
  }
  if (o.kind === "sentences") return [Array.from({ length: count }, (_, i) => (i === 0 && o.start ? START : sentence())).join(" ")];
  return Array.from({ length: count }, (_, i) => {
    const ss = Array.from({ length: 3 + Math.floor(rnd() * 4) }, sentence);
    if (i === 0 && o.start) ss[0] = START;
    return ss.join(" ");
  });
}

/** A short heading made from the first words, for the Markdown and HTML outputs. */
const heading = (paras: string[]) => {
  const w = paras[0].replace(/[.,]/g, "").split(" ").slice(0, 4).join(" ");
  return w[0].toUpperCase() + w.slice(1);
};

export function loremOut(paras: string[], f: LoremFormat, withHeading = false): string {
  if (f === "html") return (withHeading ? `<h2>${heading(paras)}</h2>\n` : "") + paras.map((p) => `<p>${p}</p>`).join("\n");
  if (f === "markdown") return (withHeading ? `## ${heading(paras)}\n\n` : "") + paras.join("\n\n");
  return paras.join("\n\n");
}
