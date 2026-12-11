// Copies the files Theme Studio's Bootstrap preview needs into public/vendor, so the preview
// loads them from PurpleTab itself (the site's security policy allows no outside CSS or fonts).
// Also DataTables' Bootstrap 5 CSS (its own and Responsive's), for the DataTables previews on /components/datatables.
// Run after updating bootstrap, datatables.net-bs5 or the @fontsource-variable packages: node scripts/copy-vendor.mjs
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = (...p) => join(root, "node_modules", ...p);
const out = (...p) => join(root, "public", "vendor", ...p);

mkdirSync(out("bootstrap"), { recursive: true });
mkdirSync(out("fonts"), { recursive: true });
mkdirSync(out("datatables"), { recursive: true });

const bs = readFileSync(nm("bootstrap", "dist", "css", "bootstrap.min.css"), "utf8").replace(/\/\*# sourceMappingURL=[^*]*\*\/\s*$/, "");
writeFileSync(out("bootstrap", "bootstrap.min.css"), bs);
copyFileSync(nm("bootstrap", "LICENSE"), out("bootstrap", "LICENSE.txt"));
const { version } = JSON.parse(readFileSync(nm("bootstrap", "package.json"), "utf8"));

// DataTables 2 with Bootstrap 5, and Responsive (MIT). Only the CSS: the previews draw what DataTables would.
const dtCss = [
  ["datatables.net-bs5", "dataTables.bootstrap5.min.css"],
  ["datatables.net-responsive-bs5", "responsive.bootstrap5.min.css"],
]
  .map(([pkg, file]) => readFileSync(nm(pkg, "css", file), "utf8").replace(/\/\*# sourceMappingURL=[^*]*\*\/\s*$/, ""))
  .join("\n");
writeFileSync(out("datatables", "datatables.bootstrap5.min.css"), dtCss);
copyFileSync(nm("datatables.net", "License.txt"), out("datatables", "LICENSE.txt"));
const dtVersion = JSON.parse(readFileSync(nm("datatables.net-bs5", "package.json"), "utf8")).version;

// [package id, family, weight range]. Every font Theme Builder offers is here, so previews show the real font.
const fonts = [
  ["figtree", "Figtree", "300 900"],
  ["nunito", "Nunito", "200 1000"],
  ["inter", "Inter", "100 900"],
  ["geist", "Geist", "100 900"],
  ["dm-sans", "DM Sans", "100 1000"],
  ["plus-jakarta-sans", "Plus Jakarta Sans", "200 800"],
  ["ibm-plex-sans", "IBM Plex Sans", "100 700"],
];
const faces = [];
for (const [id, family, weights] of fonts) {
  const pkg = nm("@fontsource-variable", id);
  copyFileSync(join(pkg, "files", `${id}-latin-wght-normal.woff2`), out("fonts", `${id}.woff2`));
  copyFileSync(join(pkg, "LICENSE"), out("fonts", `${id}-LICENSE.txt`));
  faces.push(`@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${weights};src:url(/vendor/fonts/${id}.woff2) format('woff2-variations'),url(/vendor/fonts/${id}.woff2) format('woff2')}`);
}
writeFileSync(out("fonts", "fonts.css"), `/* ${fonts.map((f) => f[1]).join(", ")} (SIL Open Font License 1.1), latin, from @fontsource-variable. */\n${faces.join("\n")}\n`);
console.log(`Copied Bootstrap ${version}, DataTables ${dtVersion} CSS and ${fonts.length} fonts to public/vendor`);

// PDF.js (Apache-2.0): the standard PDF fonts and the image decoders (JPEG 2000, JBIG2), with their licences.
// The PDF tools draw pages with these; the version folder keeps old copies from being cached after an update.
const pdfjsVersion = JSON.parse(readFileSync(nm("pdfjs-dist", "package.json"), "utf8")).version;
for (const dir of ["standard_fonts", "wasm"]) {
  mkdirSync(out("pdfjs", pdfjsVersion, dir), { recursive: true });
  for (const f of readdirSync(nm("pdfjs-dist", dir))) if (dir === "standard_fonts" || /^(jbig2|openjpeg)|^LICENSE_(PDFJS_)?(JBIG2|OPENJPEG)/.test(f)) copyFileSync(nm("pdfjs-dist", dir, f), out("pdfjs", pdfjsVersion, dir, f));
}
copyFileSync(nm("pdfjs-dist", "LICENSE"), out("pdfjs", pdfjsVersion, "LICENSE.txt"));
writeFileSync(join(root, "src", "lib", "pdf", "pdfjs-assets.ts"), `// Written by scripts/copy-vendor.mjs. Where PDF.js finds its fonts and decoders in public/vendor.\nexport const PDFJS_ASSETS = "/vendor/pdfjs/${pdfjsVersion}";\n`);
console.log(`Copied PDF.js ${pdfjsVersion} fonts and decoders`);
