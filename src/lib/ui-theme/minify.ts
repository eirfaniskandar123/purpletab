/**
 * A small, careful CSS minifier for ui.css. It only does things that can't change how the file is read:
 *
 * - removes comments, except the first one that starts with `/*!` (the file's name, version and the
 *   `@settings` line that lets Theme Builder open the file again),
 * - collapses white space and drops it where CSS doesn't need it (around `{ } ; ,`, after `:` and `(`,
 *   before `)` and `!`),
 * - drops the last `;` in a block.
 *
 * It never touches strings or `url(...)`, and never removes the spaces around `+`, `-`, `*` and `/`
 * (calc() needs them), or before `(` or `:` (`a :hover` and `and (min-width…)` mean something).
 * A test renders pages with both files and compares every computed style.
 */
export function minifyCss(css: string): string {
  let out = "";
  let space = false;
  const n = css.length;
  const push = (ch: string) => {
    if (space) {
      const prev = out[out.length - 1];
      // Where a space can go without changing the meaning.
      const dropBefore = ch === "{" || ch === "}" || ch === ";" || ch === "," || ch === ")" || ch === "!" || ch === ">";
      const dropAfter = prev === "{" || prev === "}" || prev === ";" || prev === "," || prev === ":" || prev === "(" || prev === ">" || prev === "\n" || prev === undefined;
      if (!dropBefore && !dropAfter) out += " ";
      space = false;
    }
    if (ch === "}" && out.endsWith(";")) out = out.slice(0, -1);
    out += ch;
  };
  for (let i = 0; i < n; i++) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      // A /*! comment is the file's own header (or a licence). Keep it as it is. Any other comment goes.
      if (css[i + 2] === "!") out += `${css.slice(i, stop)}\n`;
      else space = true;
      i = stop - 1;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && css[j] !== c) j += css[j] === "\\" ? 2 : 1;
      push(c);
      out += css.slice(i + 1, j + 1);
      i = j;
      continue;
    }
    if ((c === "u" || c === "U") && /^url\(/i.test(css.slice(i, i + 4)) && !/^url\(\s*["']/i.test(css.slice(i, i + 12))) {
      // url(unquoted) is copied as it is.
      const end = css.indexOf(")", i);
      const stop = end === -1 ? n : end + 1;
      push(c);
      out += css.slice(i + 1, stop);
      i = stop - 1;
      continue;
    }
    if (c === " " || c === "\n" || c === "\t" || c === "\r" || c === "\f") {
      space = true;
      continue;
    }
    push(c);
  }
  return out.endsWith("\n") ? out : `${out}\n`;
}
