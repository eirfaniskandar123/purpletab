import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content Security Policy.
 * Images are processed locally and only ever exist as data: or blob: URLs.
 * The only third party allowed is Google AdSense (script, ad frames, ad images
 * and measurement requests), which needs the Google ad domains below.
 */
const ADS_SCRIPT = [
  "https://pagead2.googlesyndication.com",
  "https://*.googlesyndication.com",
  "https://*.google.com",
  "https://*.gstatic.com",
  "https://*.adtrafficquality.google",
  "https://www.googletagservices.com",
  "https://*.doubleclick.net",
].join(" ");
const ADS_FRAME = ["https://*.doubleclick.net", "https://*.googlesyndication.com", "https://*.google.com", "https://*.adtrafficquality.google"].join(" ");
const ADS_CONNECT = ["https://*.google.com", "https://*.googlesyndication.com", "https://*.doubleclick.net", "https://*.adtrafficquality.google"].join(" ");

const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' lets WebAssembly run (qpdf in Protect & unlock PDF, PDF.js decoders). It doesn't allow JavaScript eval.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} ${ADS_SCRIPT}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  // The media tools play your own videos and sounds back to you.
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self' data: blob: ${ADS_CONNECT}`,
  `frame-src ${ADS_FRAME}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  webpack(config, { isServer }) {
    // qpdf's loader (Protect & unlock PDF) mentions Node's fs, path and crypto for running outside a browser. The browser build doesn't need them.
    if (!isServer) config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false, crypto: false };
    return config;
  },
  async redirects() {
    return [
      // Theme Studio became Theme Builder.
      { source: "/theme-studio", destination: "/theme-builder", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The recorder is the only page that may ask for the camera, microphone and screen. Ads on it still can't.
      { source: "/screen-recorder", headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=(), interest-cohort=()" }] },
      // The service worker must be re-checked on every visit so updates arrive straight away.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // The icon data's file names have the Phosphor version in them, so they never change.
      { source: "/phosphor/:file(phosphor-.*\\.json)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
