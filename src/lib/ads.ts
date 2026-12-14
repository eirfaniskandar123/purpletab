/**
 * Google AdSense configuration.
 * The publisher ID is public (it appears in every page's HTML).
 * Ad unit (slot) IDs are created in AdSense after the site is approved and are
 * set as build variables in Cloudflare (Workers Builds → Settings → Build → Variables), because NEXT_PUBLIC_ values
 * are written into the pages when they are built. An ad spot stays hidden until its ID is set.
 */
export const ADSENSE_CLIENT = "ca-pub-8626316840788846";

export const ADSENSE_SCRIPT = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

export const AD_SLOTS = {
  export: process.env.NEXT_PUBLIC_ADSENSE_SLOT_EXPORT ?? "",
  footer: process.env.NEXT_PUBLIC_ADSENSE_SLOT_FOOTER ?? "",
} as const;

export type AdSlotId = keyof typeof AD_SLOTS;
