import Link from "next/link";
import type { CSSProperties } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Logo } from "@/components/site/Logo";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { FOLDERS } from "./folders";

const PAGES = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Use", "/terms"],
];

/** How far each guide leans and stands up, so the row looks filed by hand. */
const LEANS = [-1.6, 1.1, -0.5, 1.9, -1.2, 0.7, -2, 1.3];
const STANDS = [10, 26, 0, 18, 30, 6, 22, 12];

/** The outline of a folder across the whole page, with its tab at x, from 0 to 1. What stands behind it stays hidden. */
function Outline({ x, children }: { x: number; children?: React.ReactNode }) {
  return (
    <div className="foot-line" style={{ "--x": x } as CSSProperties}>
      <div className="foot-tab">
        <svg viewBox="0 0 172 36" aria-hidden="true">
          <path d="M.5 36V11.5a11 11 0 0 1 11-11h131q8 0 11 7l12 28.5" />
        </svg>
        {children}
      </div>
    </div>
  );
}

/** The homepage's footer: the links, and the guides filed as papers in a drawer of outlined folders. */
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

      <nav aria-label="Guides" className="foot-drawer">
        <div className="foot-behind" aria-hidden="true">
          {[0.74, 0.47, 0.2, 0.62, 0.34].map((x) => (
            <Outline key={x} x={x} />
          ))}
        </div>
        <ul className="foot-papers">
          {GUIDE_LIST.map((g, i) => (
            <li key={g.slug} style={{ "--lean": `${LEANS[i % 8]}deg`, "--stand": `${STANDS[i % 8]}px`, "--i": i } as CSSProperties}>
              <Link href={guideHref(g)}>
                <b>{g.title}</b>
                <span>{g.line}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="foot-front">
          <Outline x={0}>
            <h2>Guides</h2>
          </Outline>
          <Outline x={1}>
            <Link href={GUIDES_HREF}>All {GUIDE_LIST.length} guides</Link>
          </Outline>
        </div>
      </nav>

      <div className="foot-fine">
        <span>© {new Date().getFullYear()} LocalTab</span>
        <span>Bootstrap+ is made by LocalTab and is not affiliated with Bootstrap.</span>
      </div>
    </footer>
  );
}
