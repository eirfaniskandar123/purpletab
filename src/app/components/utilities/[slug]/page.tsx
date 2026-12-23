import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComponentGuide, guideToc } from "@/components/site/ComponentGuide";
import { UtilitiesDoc } from "@/components/ui-library/UtilitiesDoc";
import { UTILITY_GUIDES } from "@/lib/component-guides";
import { ogImage } from "@/lib/seo";
import { UTILITY_PAGES } from "@/lib/ui-theme/utility-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return UTILITY_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = UTILITY_PAGES.find((u) => u.slug === slug);
  if (!p) return {};
  const url = `/components/utilities/${p.slug}`;
  return {
    title: p.metaTitle,
    description: p.description,
    alternates: { canonical: url },
    openGraph: { title: p.metaTitle, description: p.description, url, images: [ogImage("theme-builder", `${p.title} · LocalTab utilities`)] },
    twitter: { card: "summary_large_image", title: p.metaTitle, description: p.description },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!UTILITY_PAGES.some((p) => p.slug === slug)) notFound();
  const parts = UTILITY_GUIDES[slug] ?? [];
  return <UtilitiesDoc slug={slug} guide={<ComponentGuide parts={parts} small />} guideToc={guideToc(parts)} />;
}
