import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { InstallApp } from "@/components/site/InstallApp";
import { Logo } from "@/components/site/Logo";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { FOLDERS } from "./folders";

const PAGES = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];

/** The homepage's footer: the front of the drawer the folders stand in. */
export function HomeFooter() {
  return (
    <footer className="home-foot">
      <div className="home-pull" aria-hidden="true" />
      <AdSlot id="footer" className="mt-10" />
      <div className="home-cols">
        <div>
          <Logo />
          <p>Nothing is uploaded. Every tool runs in your browser.</p>
          <InstallApp />
        </div>
        <nav aria-label="Tools">
          <h2>Tools</h2>
          <ul className="home-two">
            {FOLDERS.map((f) => (
              <li key={f.id}>
                <Link href={f.href}>{f.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Guides">
          <h2>Guides</h2>
          <ul>
            {GUIDE_LIST.slice(0, 5).map((g) => (
              <li key={g.slug}>
                <Link href={guideHref(g)}>{g.title}</Link>
              </li>
            ))}
            <li>
              <Link href={GUIDES_HREF}>All {GUIDE_LIST.length} guides</Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="LocalTab">
          <h2>LocalTab</h2>
          <ul>
            {PAGES.map(([name, href]) => (
              <li key={href}>
                <Link href={href}>{name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="home-fine">
        <span>© {new Date().getFullYear()} LocalTab</span>
        <span>Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.</span>
      </div>
    </footer>
  );
}
