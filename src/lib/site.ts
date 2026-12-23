/** Public site address. NEXT_PUBLIC_SITE_URL can change it for a test copy. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://localtab.cc").replace(/\/$/, "");
export const SITE_NAME = "LocalTab";
/** Shown on the Contact page. Mail to it is forwarded by Cloudflare Email Routing. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@localtab.cc";

/**
 * Cloudflare Web Analytics site token, for the manual snippet. Leave it empty when Cloudflare adds the script by itself
 * (automatic setup). Set it as a build variable when automatic setup doesn't reach the pages.
 */
export const CF_BEACON_TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN || "";
export const SITE_DESCRIPTION =
  "Free tools for images, PDFs, video, data and text that run in your browser. Your files never leave your device. Also Theme Builder, components and icons for Bootstrap.";
