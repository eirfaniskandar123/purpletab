import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { GUIDES_HREF } from "@/guides/list";
import { barSections, hasPage, liveItemsOf, moreSections } from "@/tools/sections";
import { InstallApp } from "./InstallApp";
import { Logo } from "./Logo";

const linkCls = "text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground";

export function Footer() {
  const sections = [...barSections(), ...moreSections()];
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <AdSlot id="footer" />
      </div>
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-8 gap-y-10 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:grid-cols-[1.6fr_repeat(6,minmax(0,1fr))]">
        <div className="col-span-2 flex max-w-xs flex-col gap-3 sm:col-span-3 lg:col-span-1">
          <Logo />
          <p className="text-sm leading-relaxed text-muted-foreground">Free tools that run in your browser, so your files never leave your device.</p>
          <InstallApp />
        </div>
        {sections.map((s) => (
          <nav key={s.id} aria-label={s.title} className="flex flex-col gap-2.5">
            <p className="text-sm font-semibold">{s.name}</p>
            {liveItemsOf(s)
              .slice(0, 5)
              .map((i) => (
                <Link key={i.href} href={i.href} className={linkCls}>
                  {i.name}
                </Link>
              ))}
            {hasPage(s) && (
              <Link href={s.href} className="text-sm font-medium underline underline-offset-4">
                {s.id === "bootstrap" ? "Bootstrap+ home" : `All ${liveItemsOf(s).length}`}
              </Link>
            )}
          </nav>
        ))}
        <nav aria-label="LocalTab" className="flex flex-col gap-2.5">
          <p className="text-sm font-semibold">LocalTab</p>
          <Link href={GUIDES_HREF} className={linkCls}>
            Guides
          </Link>
          <Link href="/about" className={linkCls}>
            About
          </Link>
          <Link href="/contact" className={linkCls}>
            Contact
          </Link>
          <Link href="/privacy" className={linkCls}>
            Privacy Policy
          </Link>
          <Link href="/terms" className={linkCls}>
            Terms of Use
          </Link>
        </nav>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-1 border-t border-border px-4 py-5 text-xs text-muted-foreground sm:px-6">
        <span>© {new Date().getFullYear()} LocalTab</span>
        <span>Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.</span>
      </div>
    </footer>
  );
}
