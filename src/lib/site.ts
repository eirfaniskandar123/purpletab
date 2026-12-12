/** Public site address. Set NEXT_PUBLIC_SITE_URL once a domain is connected. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://purple-tab.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "LocalTab";
/** Shown on the Contact page when set (for example after a domain with email is connected). */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const SITE_DESCRIPTION =
  "Free tools for images, PDFs, video, data and text that run in your browser. Your files never leave your device. Also Theme Builder, components and icons for Bootstrap.";
