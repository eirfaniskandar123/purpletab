import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComponentGuide, guideToc } from "@/components/site/ComponentGuide";
import { ComponentDoc } from "@/components/ui-library/ComponentDoc";
import { COMPONENT_GUIDES } from "@/lib/component-guides";
import { ogImage } from "@/lib/seo";
import { UI_COMPONENTS, componentById } from "@/lib/ui-theme/components";

export const dynamicParams = false;

export function generateStaticParams() {
  return UI_COMPONENTS.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = componentById(id);
  if (!c) return {};
  const title = `${c.name} component for Laravel and Bootstrap`;
  return {
    title,
    description: c.lede,
    alternates: { canonical: `/components/${c.id}` },
    openGraph: { title, description: c.lede, url: `/components/${c.id}`, images: [ogImage("theme-builder", `${c.name} · LocalTab components`)] },
    twitter: { card: "summary_large_image", title, description: c.lede },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!componentById(id)) notFound();
  const parts = COMPONENT_GUIDES[id] ?? [];
  return <ComponentDoc id={id} guide={<ComponentGuide parts={parts} />} guideToc={guideToc(parts)} />;
}
