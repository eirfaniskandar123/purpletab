import Link from "next/link";
import type { CSSProperties } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Logo } from "@/components/site/Logo";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { FileBelt } from "./FileBelt";
import { FOLDERS } from "./folders";

const PAGES = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];

/** The outline of a folder across the whole page, with its tab at x, from 0 to 1. What stands behind it stays hidden. */
function Outline({ x }: { x: number }) {
  return (
    <div className="foot-line" style={{ "--tab": x } as CSSProperties}>
      <svg className="foot-tab" viewBox="0 0 172 36">
        <path d="M.5 36V11.5a11 11 0 0 1 11-11h131q8 0 11 7l12 28.5" />
      </svg>
    </div>
  );
}

/** The homepage's footer: the links, and files riding through a tab in front of a stack of outlined folders. */
export function HomeFooter() {
  return (
    <footer className="home-foot">
      <AdSlot id="footer" className="pt-10" />
      <div className="foot-links">
        <div>
          <Logo />
          <p>Nothing is uploaded. Every tool runs in your browser.</p>
        </div>
        <nav aria-label="Tools">
          <h2>Tools</h2>
          <ul className="foot-columns">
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
            {GUIDE_LIST.map((g) => (
              <li key={g.slug}>
                <Link href={guideHref(g)}>{g.title}</Link>
              </li>
            ))}
            <li>
              <Link href={GUIDES_HREF}>All guides</Link>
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

      <div className="foot-stage">
        <div className="foot-behind" aria-hidden="true">
          {[0.74, 0.47, 0.2, 0.62, 0.34].map((x) => (
            <Outline key={x} x={x} />
          ))}
        </div>
        <FileBelt />
      </div>

      <div className="foot-fine">
        <span>© {new Date().getFullYear()} LocalTab</span>
        <span>Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.</span>
      </div>
    </footer>
  );
}
