// Writes public/_headers and public/_redirects (Cloudflare's security headers, caching and redirects) from
// src/lib/site-headers.mjs. `npm run build` runs it first, so the files always match the code.
import { writeFileSync } from "node:fs";
import { headersFile, redirectsFile } from "../src/lib/site-headers.mjs";

writeFileSync("public/_headers", headersFile());
writeFileSync("public/_redirects", redirectsFile());
console.log("Wrote public/_headers and public/_redirects");
