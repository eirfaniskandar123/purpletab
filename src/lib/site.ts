/** Public site address. Set NEXT_PUBLIC_SITE_URL once a domain is connected. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://purple-tab.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "PurpleTab";
/** Shown on the Contact page when set (for example after a domain with email is connected). */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const SITE_DESCRIPTION =
  "Free image tools that run in your browser: compress, resize, crop, convert and clean images, and make app icons and favicons. Plus a design kit for developers: Theme Builder, copy-paste components and 3,600+ icons for Laravel and Bootstrap.";
