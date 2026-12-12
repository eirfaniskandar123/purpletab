import type { Metadata } from "next";
import { RecentTracker } from "@/components/tool/RecentTracker";
import { ComponentGrid, MovedSections, ThemeBuilderCard } from "@/components/ui-library/ComponentGrid";
import { Sidebar } from "@/components/ui-library/Nav";
import { ogImage } from "@/lib/seo";
import { UI_COMPONENTS } from "@/lib/ui-theme/components";

const title = "Bootstrap components for Laravel, to copy and paste";
const description = `${UI_COMPONENTS.length} components for Laravel and Bootstrap: Blade components and plain HTML, with many styles, sizes and colours. Add one ui.css file, then copy what you need. Your existing pages don't change.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/components" },
  openGraph: { title, description, url: "/components", images: [ogImage("theme-builder", "Components · PurpleTab")] },
  twitter: { card: "summary_large_image", title, description },
};

export default function Page() {
  return (
    <div className="mx-auto grid max-w-360 grid-cols-[minmax(0,1fr)] gap-x-10 px-4 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Sidebar current="index" />
      <main className="min-w-0 pb-24 pt-8 lg:pt-12">
        <MovedSections />
        <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.6rem]">Components</h1>
        <p className="mt-3 max-w-[62ch] text-lg text-muted-foreground">Ready-made Bootstrap components for Laravel Blade and plain HTML. Copy the code into your page, and it works.</p>
        <p className="mt-2 max-w-[62ch] text-muted-foreground">
          Every component takes its look from ui.css, one theme file. Use the default look, or make one in your own colours. Your existing Bootstrap pages don&apos;t change.
        </p>
        <ThemeBuilderCard />
        <ComponentGrid />
      </main>
      <RecentTracker slug="components" />
    </div>
  );
}
