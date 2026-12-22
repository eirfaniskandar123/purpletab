/**
 * Equation editor, the parts without a page: ready-made formulas, the buttons, standard LaTeX, plain error messages
 * and the equations people keep.
 */

export const FORMULAS: [name: string, tex: string][] = [
  ["Mean", "\\bar{x}=\\frac{1}{n}\\sum_{i=1}^{n}x_i"],
  ["Standard deviation", "s=\\sqrt{\\frac{\\sum_{i=1}^{n}(x_i-\\bar{x})^2}{n-1}}"],
  ["Confidence interval", "\\bar{x}\\pm t_{\\alpha/2,\\,n-1}\\frac{s}{\\sqrt{n}}"],
  ["t test, two groups", "t=\\frac{\\bar{x}_1-\\bar{x}_2}{\\sqrt{\\frac{s_1^2}{n_1}+\\frac{s_2^2}{n_2}}}"],
  ["Chi-square", "\\chi^2=\\sum\\frac{(O-E)^2}{E}"],
  ["Correlation", "r=\\frac{\\sum(x_i-\\bar{x})(y_i-\\bar{y})}{\\sqrt{\\sum(x_i-\\bar{x})^2\\sum(y_i-\\bar{y})^2}}"],
  ["Straight-line regression", "y_i=\\beta_0+\\beta_1x_i+\\varepsilon_i"],
  ["Logistic regression", "\\ln\\left(\\frac{p}{1-p}\\right)=\\beta_0+\\beta_1x"],
  ["Cohen’s d", "d=\\frac{\\bar{x}_1-\\bar{x}_2}{s_p}"],
  ["Cronbach’s alpha", "\\alpha=\\frac{k}{k-1}\\left(1-\\frac{\\sum_{i=1}^{k}\\sigma_i^2}{\\sigma_X^2}\\right)"],
  ["Sample size", "n_0=\\frac{z^2p(1-p)}{e^2}"],
];

export interface Key {
  name: string;
  /** What the button shows. */
  face: string;
  /** What goes in. `#@` is what's selected or just before, `#0` what's selected, and `#?` an empty box. */
  put: string;
}
const B = "\\square ";
const key = (face: string, put: string, name: string): Key => ({ face, put, name });

export type Tab = "common" | "greek" | "signs";
export const KEYS: Record<Tab, Key[]> = {
  common: [
    key(`\\frac{${B}}{${B}}`, "\\frac{#@}{#?}", "Fraction"),
    key(`x^{${B}}`, "#@^{#?}", "Power"),
    key(`x_{${B}}`, "#@_{#?}", "Lower index"),
    key(`\\sqrt{${B}}`, "\\sqrt{#0}", "Square root"),
    key(`\\sqrt[n]{${B}}`, "\\sqrt[#?]{#0}", "Other root"),
    key(`\\left(${B}\\right)`, "\\left(#0\\right)", "Brackets"),
    key("\\bar{x}", "\\bar{#@}", "Bar"),
    key("\\hat{x}", "\\hat{#@}", "Hat"),
    key("\\sum_{i=1}^{n}", "\\sum_{#?}^{#?}", "Sum"),
    key("\\prod", "\\prod_{#?}^{#?}", "Product"),
    key("\\int_a^b", "\\int_{#?}^{#?}", "Integral"),
    key("\\lim", "\\lim_{#?\\to #?}", "Limit"),
    key("\\ln", "\\ln", "Natural log"),
    key("\\left|x\\right|", "\\left|#0\\right|", "Absolute value"),
    key(`\\begin{bmatrix}${B}&${B}\\\\${B}&${B}\\end{bmatrix}`, "\\begin{bmatrix}#?&#?\\\\#?&#?\\end{bmatrix}", "Matrix"),
    key(`\\begin{cases}${B}\\\\${B}\\end{cases}`, "\\begin{cases}#?&#?\\\\#?&#?\\end{cases}", "Cases"),
  ],
  greek: "alpha beta gamma delta varepsilon theta lambda mu pi rho sigma tau phi chi psi omega Gamma Delta Theta Lambda Sigma Phi Psi Omega".split(" ").map((g) => key(`\\${g}`, `\\${g}`, /^[A-Z]/.test(g) ? `Capital ${g.toLowerCase()}` : g.replace("var", "").replace(/^./, (c) => c.toUpperCase()))),
  signs: (
    [
      ["\\pm", "Plus or minus"],
      ["\\times", "Times"],
      ["\\cdot", "Dot"],
      ["\\div", "Divided by"],
      ["\\neq", "Not equal"],
      ["\\approx", "About equal"],
      ["\\leq", "At most"],
      ["\\geq", "At least"],
      ["\\ll", "Much less"],
      ["\\gg", "Much more"],
      ["\\sim", "Distributed as"],
      ["\\propto", "In proportion to"],
      ["\\infty", "Infinity"],
      ["\\partial", "Partial"],
      ["\\nabla", "Nabla"],
      ["\\in", "In"],
      ["\\notin", "Not in"],
      ["\\subset", "Part of"],
      ["\\cup", "Union"],
      ["\\cap", "Intersection"],
      ["\\forall", "For all"],
      ["\\exists", "There is"],
      ["\\rightarrow", "Arrow"],
      ["\\Rightarrow", "Implies"],
      ["\\leftrightarrow", "Arrow both ways"],
      ["^{\\circ}", "Degree"],
    ] as const
  ).map(([tex, name]) => key(tex, tex, name)),
};

/** The typing box has some commands of its own. Other LaTeX programs don't know them, so they become standard ones. */
const STANDARD: [own: string, tex: string][] = [
  ["differentialD", "\\mathrm{d}"],
  ["capitalDifferentialD", "\\mathrm{D}"],
  ["exponentialE", "\\mathrm{e}"],
  ["imaginaryI", "\\mathrm{i}"],
  ["imaginaryJ", "\\mathrm{j}"],
  ["degree", "{}^{\\circ}"],
  ["doubleprime", "\\prime\\prime "],
  ["questeq", "\\stackrel{?}{=}"],
  ["coloneq", ":="],
  ["Colon", "::"],
  ["slash", "/"],
  ["twoheadrightarrowtail", "\\twoheadrightarrow "],
  ["mleft", "\\left"],
  ["mright", "\\right"],
];
export function standardTex(tex: string): string {
  for (const [own, use] of STANDARD) tex = tex.replace(new RegExp(`\\\\${own}(?![a-zA-Z]) *`, "g"), () => use);
  return tex.trim();
}

/** Empty boxes that still need something in them. */
export const hasGaps = (tex: string) => /\\placeholder(?![a-zA-Z])|#\?/.test(tex);

/** Definitions would stay for the next equation, and the copied LaTeX wouldn't work without them. */
const DEFINES = /\\(?:(?:re)?new(?:command|environment)|providecommand|DeclareMathOperator|[egx]?def|let)(?![a-zA-Z])/;
export const definesOwn = (tex: string): string | null => {
  const m = DEFINES.exec(tex);
  return m && `${m[0]} doesn’t work here. Write out what it stands for.`;
};

const SAY: [RegExp, string | ((m: RegExpExecArray) => string)][] = [
  [/missing close brace/i, "A closing } is missing."],
  [/missing open brace/i, "There is one } too many."],
  [/Undefined control sequence\s*(\\(?:[a-zA-Z]+|.))?/i, (m) => `${m[1] ?? "One command"} isn’t a LaTeX command this tool knows.`],
  [/Unknown environment '([^']*)'/i, (m) => `\\begin{${m[1]}} isn’t something this tool knows.`],
  [/Missing \\end\{(\w+\*?)\}/i, (m) => `\\end{${m[1]}} is missing.`],
  [/\\left|\\right/i, "A bracket opens but doesn’t close. Every \\left needs a \\right."],
  [/Missing argument/i, "Something is missing after the last command."],
  [/Double (?:exponent|superscript)/i, "There are two powers in a row. Put { } around the first one with its power."],
  [/Double subscript/i, "There are two lower indexes in a row. Put { } around the first one with its index."],
  [/Misplaced &/i, "An & only works inside a matrix or a list of lines."],
];
/** What went wrong, from MathJax's own message. */
export function sayWhy(message: string): string {
  for (const [re, t] of SAY) {
    const m = re.exec(message);
    if (m) return typeof t === "string" ? t : t(m);
  }
  return "This LaTeX isn’t finished yet, or has a mistake in it.";
}

/** White space around the picture, in points, so nothing touches the edge. */
export const EDGE = 2;
export const pixelsOf = (pt: number, dpi: number) => Math.ceil(((pt + EDGE * 2) / 72) * dpi);
/** The longest side and the area every browser can draw. */
export const tooBig = (w: number, h: number) => Math.max(w, h) > 16000 || w * h > 100e6;

const KEPT = "localtab:equations";
export const MOST_KEPT = 100;
const LONGEST = 5000;
export function loadKept(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "[]");
    return Array.isArray(v) ? [...new Set(v.filter((t): t is string => typeof t === "string" && !!t.trim() && t.length <= LONGEST))].slice(0, MOST_KEPT) : [];
  } catch {
    return [];
  }
}
/** True when it's saved. */
export function saveKept(list: string[]): boolean {
  try {
    if (list.length) localStorage.setItem(KEPT, JSON.stringify(list));
    else localStorage.removeItem(KEPT);
    return true;
  } catch {
    return false;
  }
}
