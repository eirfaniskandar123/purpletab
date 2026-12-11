export type CaseId = "upper" | "lower" | "title" | "sentence" | "camel" | "pascal" | "snake" | "kebab" | "constant" | "dot";

export const CASES: { id: CaseId; label: string; example: string }[] = [
  { id: "sentence", label: "Sentence case", example: "Hello world" },
  { id: "title", label: "Title Case", example: "Hello World" },
  { id: "upper", label: "UPPER CASE", example: "HELLO WORLD" },
  { id: "lower", label: "lower case", example: "hello world" },
  { id: "camel", label: "camelCase", example: "helloWorld" },
  { id: "pascal", label: "PascalCase", example: "HelloWorld" },
  { id: "snake", label: "snake_case", example: "hello_world" },
  { id: "kebab", label: "kebab-case", example: "hello-world" },
  { id: "constant", label: "CONSTANT_CASE", example: "HELLO_WORLD" },
  { id: "dot", label: "dot.case", example: "hello.world" },
];

/** Small words kept lower case inside titles. */
const SMALL = new Set("a an and as at but by en for if in nor of on or per the to v vs via".split(" "));

/** Split names like XMLHttpRequest, user_id, my-var or "two words" into words. */
export function splitWords(s: string): string[] {
  return (
    s
      .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
      .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, "$1 $2")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

const cap = (w: string) => w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase();

/** Change the case of each line on its own, so lists keep their lines. */
export function convertCase(text: string, to: CaseId): string {
  return text
    .split(/(\r?\n)/)
    .map((line) => (/^\r?\n$/.test(line) ? line : convertLine(line, to)))
    .join("");
}

function convertLine(line: string, to: CaseId): string {
  switch (to) {
    case "upper":
      return line.toLocaleUpperCase();
    case "lower":
      return line.toLocaleLowerCase();
    case "sentence":
      return line.toLocaleLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase());
    case "title": {
      let i = 0;
      return line.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w) => {
        const first = i++ === 0;
        const lower = w.toLocaleLowerCase();
        if (!first && SMALL.has(lower)) return lower;
        // Leave names with their own mix of capitals alone (iPhone, McDonald, XMLHttpRequest).
        const mixed = /\p{Ll}/u.test(w) && /\p{Lu}/u.test(w.slice(1));
        return mixed ? w : cap(w);
      });
    }
  }
  const words = splitWords(line).map((w) => w.toLocaleLowerCase());
  if (!words.length) return line;
  const lead = line.match(/^\s*/)![0];
  if (to === "camel") return lead + words[0] + words.slice(1).map(cap).join("");
  if (to === "pascal") return lead + words.map(cap).join("");
  if (to === "snake") return lead + words.join("_");
  if (to === "kebab") return lead + words.join("-");
  if (to === "dot") return lead + words.join(".");
  return lead + words.join("_").toLocaleUpperCase();
}
