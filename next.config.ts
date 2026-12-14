import type { NextConfig } from "next";
import { headerRules, REDIRECTS } from "./src/lib/site-headers.mjs";

const isDev = process.env.NODE_ENV === "development";

/** Cloudflare's "/*" and "/path/*" become Next's "/:path*" and "/path/:rest*". */
const toNext = (path: string) => path.replace(/\*$/, ":rest*").replace(/^\/:rest\*$/, "/:path*");

/**
 * The site is built as plain files (`out/`), served by Cloudflare. There is no server code.
 * Security headers, caching and redirects live in src/lib/site-headers.mjs: on Cloudflare they become public/_headers and
 * public/_redirects (see scripts/write-site-files.mjs). `next dev` serves the same ones here.
 */
const nextConfig: NextConfig = {
  output: "export",
  poweredByHeader: false,
  reactStrictMode: true,
  webpack(config, { isServer }) {
    // qpdf's loader (Protect & unlock PDF) mentions Node's fs, path and crypto for running outside a browser. The browser build doesn't need them.
    if (!isServer) config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false, crypto: false };
    return config;
  },
  ...(isDev && {
    async redirects() {
      return REDIRECTS.map((r) => ({ source: r.from, destination: r.to, permanent: true }));
    },
    async headers() {
      // Next lets a later rule replace an earlier one's header, so "! Name" needs no special handling here.
      return headerRules(true)
        .filter((r) => !r.path.startsWith("/_next/") && !r.path.includes("-*"))
        .map((r) => ({ source: toNext(r.path), headers: r.headers.map(([key, value]) => ({ key, value })) }));
    },
  }),
};

export default nextConfig;
