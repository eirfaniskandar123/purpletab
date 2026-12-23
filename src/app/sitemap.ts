import type { MetadataRoute } from "next";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { SITE_URL } from "@/lib/site";
import { UI_COMPONENTS as COMPONENTS } from "@/lib/ui-theme/components";
import { UTILITY_PAGES, utilityHref } from "@/lib/ui-theme/utility-pages";
import { AI_HREF } from "@/tools/ai-tools";
import { LIVE_TOOLS } from "@/tools/registry";
import { hasPage, SECTIONS } from "@/tools/sections";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    // Section pages (only sections with enough tools have one), then every tool and design kit page.
    ...SECTIONS.filter(hasPage).map((s) => ({ url: `${SITE_URL}${s.href}`, changeFrequency: "weekly" as const, priority: 0.9 })),
    { url: `${SITE_URL}${AI_HREF}`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}${GUIDES_HREF}`, changeFrequency: "monthly", priority: 0.8 },
    ...GUIDE_LIST.map((g) => ({ url: `${SITE_URL}${guideHref(g)}`, lastModified: g.updated, changeFrequency: "monthly" as const, priority: 0.8 })),
    // Every tool and design kit page, /components included.
    ...LIVE_TOOLS.map((t) => ({ url: `${SITE_URL}/${t.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...COMPONENTS.map((c) => ({ url: `${SITE_URL}/components/${c.id}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    { url: `${SITE_URL}/components/install`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/components/utilities`, changeFrequency: "monthly", priority: 0.5 },
    ...UTILITY_PAGES.map((p) => ({ url: `${SITE_URL}${utilityHref(p.slug)}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    { url: `${SITE_URL}/components/whats-new`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/components/datatables`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/tools`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
