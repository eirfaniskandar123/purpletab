import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";
import { getTool } from "@/tools/registry";

/** Share image for a page (built at deploy time by src/app/og/[slug]). */
export function ogImage(slug: string, alt: string) {
  return { url: `/og/${slug}.png`, width: 1200, height: 630, alt };
}

/** Title, description, canonical URL and share cards for a tool page. */
export function toolMetadata(slug: string): Metadata {
  const tool = getTool(slug);
  if (!tool) return {};
  const title = tool.title ?? tool.name;
  const description = tool.description ?? tool.short;
  const image = ogImage(slug, `${tool.name} · ${SITE_NAME}`);
  return {
    title,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { title, description, url: `/${slug}`, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
