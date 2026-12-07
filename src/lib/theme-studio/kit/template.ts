/**
 * Reads a Bootstrap template's compiled CSS (for example public/assets/css/styles.css) in the browser
 * and finds its colours, corners, fonts and anything that would stop a theme from applying cleanly.
 * Nothing is uploaded; the text never leaves the page.
 */

export interface Decl {
  v: string;
  imp: boolean;
}

export interface TemplateNote {
  level: "warn" | "info";
  text: string;
}

export interface TemplateInfo {
  file: string;
  /** File size in bytes. */
  bytes: number;
  version: string | null;
  /** --bs-* custom properties on :root / [data-bs-theme=light], without the --bs- prefix. */
  vars: Record<string, Decl>;
  /** The same for [data-bs-theme=dark]. */
  dark: Record<string, Decl>;
  colors: { name: string; hex: string }[];
  notes: TemplateNote[];
  radius: { button?: string; input?: string; card?: string; badge?: string };
  cardBorder: number | null;
  font: { name: string; stack: string; remote: boolean } | null;
  size: number | null;
  weight: number | null;
  colorThemes: string[];
  /** Template parts and plugins the file styles (sidebar, DataTables, …). Left as they are. */
  parts: string[];
  bodyFontImportant: boolean;
  /** True when the file contains Bootstrap's own component rules, not only overrides. */
  complete: boolean;
}

export interface Rgba {
  hex: string;
  a: number;
}

const toHex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
export const rgbHex = (r: number, g: number, b: number) => `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;

/** #rgb, #rrggbb, rgb()/rgba() (comma or space syntax), white, black. Anything else → null. */
export function parseColor(value: string | undefined | null): Rgba | null {
  if (!value) return null;
  const v = String(value).trim().replace(/\s*!important$/i, "");
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return { hex: `#${h.toLowerCase()}`, a: 1 };
  }
  m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const a = m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { hex: rgbHex(+m[1], +m[2], +m[3]), a };
  }
  if (/^white$/i.test(v)) return { hex: "#ffffff", a: 1 };
  if (/^black$/i.test(v)) return { hex: "#000000", a: 1 };
  return null;
}

export function toPx(value: string | undefined | null): number | null {
  if (value == null) return null;
  const v = String(value).trim();
  const n = parseFloat(v);
  if (Number.isNaN(n)) return null;
  return /rem$/.test(v) ? n * 16 : n;
}

const EXCLUDED = new Set([
  "white",
  "black",
  "body-color",
  "body-bg",
  "emphasis-color",
  "secondary-color",
  "secondary-bg",
  "tertiary-color",
  "tertiary-bg",
  "link-color",
  "link-hover-color",
  "highlight-bg",
  "highlight-color",
  "code-color",
  "border-color",
]);

const KNOWN_PARTS: [string, RegExp][] = [
  ["Sidebar", /\.left-sidebar|\.sidebar-nav/],
  ["Top bar", /\.topbar/],
  ["Theme customizer", /\.customizer/],
  ["DataTables", /dataTables?/],
  ["Select2", /select2/],
  ["ApexCharts", /apexcharts/],
  ["FullCalendar", /\.fc-/],
  ["SweetAlert2", /swal2/],
  ["Toastr", /toast-container/],
  ["Date pickers", /datepicker|daterangepicker/],
  ["Text editors", /\.ql-|\.tox |note-editor|cke_/],
  ["Maps", /jvectormap/],
  ["Range sliders", /noUi-/],
  ["Tabler icons", /tabler-icons/],
];

function decls(body: string): Record<string, Decl> {
  const out: Record<string, Decl> = {};
  for (const d of body.split(";")) {
    const i = d.indexOf(":");
    if (i < 0) continue;
    const k = d.slice(0, i).trim();
    let v = d.slice(i + 1).trim();
    const imp = /!important\s*$/i.test(v);
    v = v.replace(/\s*!important\s*$/i, "");
    if (k) out[k] = { v, imp };
  }
  return out;
}

/** Later declarations win, except over an earlier !important one (like the browser). */
function putVars(target: Record<string, Decl>, o: Record<string, Decl>) {
  for (const [k, d] of Object.entries(o)) {
    if (!k.startsWith("--bs-")) continue;
    const key = k.slice(5);
    const prev = target[key];
    if (prev && prev.imp && !d.imp) continue;
    target[key] = d;
  }
}

export class TemplateError extends Error {}

export function parseTemplate(css: string, file = "styles.css"): TemplateInfo {
  if (css.length > 20 * 1024 * 1024) throw new TemplateError("This file is over 20 MB, which is too big for a theme file. Pick your template's main CSS file.");
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: TemplateInfo = {
    file,
    bytes: css.length,
    version: css.match(/Bootstrap\s+v?(\d+\.\d+(?:\.\d+)?)/i)?.[1] ?? null,
    vars: {},
    dark: {},
    colors: [],
    notes: [],
    radius: {},
    cardBorder: null,
    font: null,
    size: null,
    weight: null,
    colorThemes: [],
    parts: [],
    bodyFontImportant: false,
    complete: false,
  };
  const themes = new Set<string>();
  let scss = 0;
  let textPrimary: Decl | null = null;
  let bgGradient = false;
  let headingColorImp = false;
  let btnBg: string | null = null;

  // Innermost rules: "selector { declarations }" (rules inside @media are read too).
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    const sel = m[1].trim().replace(/\s+/g, " ").replace(/["']/g, "");
    const body = m[2];
    if (sel.startsWith("@")) continue;
    if (/\$[a-z][\w-]*|shade-color\(|tint-color\(/i.test(body)) scss++;
    const theme = sel.match(/data-color-theme=([\w-]+)/);
    if (theme) {
      themes.add(theme[1]);
      continue;
    }
    if (/^(:root|:root, ?\[data-bs-theme=light\]|\[data-bs-theme=light\])$/.test(sel) && body.includes("--bs-")) {
      putVars(out.vars, decls(body));
      continue;
    }
    if (sel === "[data-bs-theme=dark]") {
      putVars(out.dark, decls(body));
      continue;
    }
    const o = decls(body);
    const parts = sel.split(",").map((s) => s.trim());
    if (sel === ".btn" && o["--bs-btn-border-radius"]) out.radius.button = o["--bs-btn-border-radius"].v;
    else if (sel === ".card") {
      if (o["--bs-card-border-radius"]) out.radius.card = o["--bs-card-border-radius"].v;
      if (o["--bs-card-border-width"]) out.cardBorder = toPx(o["--bs-card-border-width"].v);
    } else if (sel === ".badge" && o["--bs-badge-border-radius"]) out.radius.badge = o["--bs-badge-border-radius"].v;
    else if (sel === ".form-control" && o["border-radius"]) out.radius.input = o["border-radius"].v;
    else if (sel === ".btn-primary" && o["--bs-btn-bg"]) btnBg = o["--bs-btn-bg"].v;
    else if (sel === ".text-primary" && o.color && !/var\(/.test(o.color.v)) textPrimary = o.color;
    else if (sel === ".bg-primary" && o.background && /gradient/.test(o.background.v)) bgGradient = true;
    else if (sel === "body" && o["font-family"]?.imp) out.bodyFontImportant = true;
    if (parts.includes("h1") && parts.includes("h6")) {
      if (o["font-weight"]) out.weight = parseInt(o["font-weight"].v, 10) || out.weight;
      if (o.color?.imp) headingColorImp = true;
    }
  }

  if (!out.vars.primary) {
    throw new TemplateError(
      "We couldn't find Bootstrap's colour settings (--bs-primary) in this file. Pick your template's main CSS file, not a plugin or icon file.",
    );
  }
  out.colorThemes = [...themes];

  for (const k of Object.keys(out.vars)) {
    if (!k.endsWith("-rgb")) continue;
    const name = k.slice(0, -4);
    if (EXCLUDED.has(name) || !out.vars[name] || !/^[a-z][a-z0-9-]*$/.test(name)) continue;
    const c = parseColor(out.vars[name].v);
    if (!c) continue;
    out.colors.push({ name, hex: c.hex });
    const rgb = out.vars[k].v.split(",").map((x) => parseInt(x, 10));
    const want = [1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16));
    if (rgb.length === 3 && rgb.every((x) => !Number.isNaN(x)) && rgb.some((x, i) => Math.abs(x - want[i]) > 2)) {
      const other = rgbHex(rgb[0], rgb[1], rgb[2]);
      out.notes.push({
        level: "warn",
        text: `--bs-${name} is ${c.hex}, but --bs-${name}-rgb is ${rgb.join(", ")} (${other}). Badges, bg-${name} and text-bg-${name} show ${other}. Your theme file sets both to the same colour.`,
      });
    }
  }
  out.colors.sort((a, b) => (a.name === "primary" ? -1 : b.name === "primary" ? 1 : 0));
  if (!out.colors.length || out.colors[0].name !== "primary") {
    const p = parseColor(out.vars.primary.v);
    if (!p) throw new TemplateError("The primary colour in this file isn't a colour we can read (we read #hex and rgb() values).");
    out.colors.unshift({ name: "primary", hex: p.hex });
  }

  const ff = out.vars["font-sans-serif"] ?? out.vars["body-font-family"];
  if (ff && !/var\(/.test(ff.v)) {
    const name = ff.v.split(",")[0].trim().replace(/["']/g, "");
    const remote = new RegExp(`@import\\s+url\\(["']?https?://[^)]*${name.replace(/\s+/g, "[+ ]")}`, "i").test(css);
    out.font = { name, stack: ff.v, remote };
  }
  out.size = toPx(out.vars["body-font-size"]?.v);

  const primary = out.colors[0].hex;
  const btn = parseColor(btnBg);
  if (btn) {
    out.notes.push({
      level: "info",
      text:
        btn.hex === primary
          ? `Button colours are written into the file (${btn.hex}) instead of reading --bs-primary, so changing --bs-primary alone won't change buttons. Your theme file sets every button style directly.`
          : `Primary buttons use ${btn.hex}, which isn't your --bs-primary (${primary}). Your theme file makes them match.`,
    });
  }
  if (textPrimary) out.notes.push({ level: "warn", text: `.text-primary is fixed to ${textPrimary.v}${textPrimary.imp ? " with !important" : ""}, so it ignores the primary colour. Your theme file corrects it.` });
  if (bgGradient) out.notes.push({ level: "info", text: "bg-primary is a gradient in your template. Your theme replaces it with your primary colour." });
  if (out.colorThemes.length) {
    out.notes.push({
      level: "warn",
      text: `Your template has ${out.colorThemes.length} colour themes (${out.colorThemes.join(", ")}), switched with data-color-theme on the <html> tag. Remove that attribute so your colours are used. The install guide shows where.`,
    });
  }
  if (scss) out.notes.push({ level: "info", text: `${scss} rule${scss > 1 ? "s" : ""} contain SCSS code that browsers can't read, like shade-color(…) or $border-color-dark. Browsers skip those lines. Your theme file uses real values instead.` });
  if (out.bodyFontImportant) out.notes.push({ level: "info", text: "The font is forced on <body> with !important. Your theme file does the same, so your font choice still applies." });
  if (headingColorImp) out.notes.push({ level: "info", text: "Heading colours are forced with !important. Your theme leaves heading colours as they are." });
  if (out.font?.remote) out.notes.push({ level: "info", text: `${out.font.name} is loaded from an outside font site, which this preview can't use. Upload the font files to see it exactly; your app still loads it as before.` });
  if (Object.keys(out.dark).length) out.notes.push({ level: "info", text: "Dark mode found. Your theme keeps the template's dark backgrounds and puts your colours on top." });

  out.parts = KNOWN_PARTS.filter(([, r]) => r.test(clean)).map(([n]) => n);
  out.complete = /\.btn\s*\{[^}]*display\s*:/.test(clean) && /\.row\s*\{[^}]*display\s*:/.test(clean);
  if (!out.complete) out.notes.push({ level: "info", text: "This file only changes parts of Bootstrap, so the preview puts standard Bootstrap underneath it. If your layout loads bootstrap.min.css too, that matches." });
  if (out.version && primary === "#0d6efd" && !out.colorThemes.length && !out.parts.length) {
    out.notes.push({ level: "info", text: "This looks like the standard Bootstrap file. If nobody changed it, choose Plain Bootstrap instead." });
  }
  return out;
}

/**
 * The template's CSS made safe to drop into the preview frame: no way to close the <style> tag,
 * and no imports from other sites (the site's security policy blocks them anyway).
 */
export function previewCss(css: string) {
  return css
    .replace(/<\/style/gi, "<\\/style")
    .replace(/@import\s+url\(\s*["']?(?:https?:)?\/\/[^)]*\)[^;]*;?/gi, "")
    .replace(/@import\s+["'](?:https?:)?\/\/[^"']*["'][^;]*;?/gi, "");
}
