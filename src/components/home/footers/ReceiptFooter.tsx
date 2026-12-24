"use client";

import Link from "next/link";
import { type CSSProperties, useRef } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Logo } from "@/components/site/Logo";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { LIVE_TOOLS } from "@/tools/registry";
import { FOLDERS, shadesOf } from "../folders";
import { Fine, PAGES, useLoop } from "./parts";
import "./footers.css";

/** Jobs on the receipt that keeps printing. Every one is a tool on the site. */
const JOBS = [
  ["invoice.pdf", "invoice.xlsx"],
  ["IMG_2043.heic", "IMG_2043.jpg"],
  ["talk.mp4", "talk.mp3"],
  ["mug.jpg", "mug.png"],
  ["contract.pdf", "signed.pdf"],
];
const BARS = [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 1, 2, 4, 1, 2, 3, 1, 1, 3, 1, 2, 2, 1, 4, 1, 2];

/** The bars of a barcode, each with a gap after it. */
function Barcode() {
  let x = 0;
  const d = BARS.map((w) => {
    const bar = `M${x} 0h${w}v30h-${w}z`;
    x += w + 1.6;
    return bar;
  }).join("");
  return (
    <svg className="rc-bars" viewBox={`0 0 ${x - 1.6} 30`} preserveAspectRatio="none" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const Row = ({ name, value }: { name: string; value: string | number }) => (
  <p className="rc-row">
    <span>{name}</span>
    <i />
    <span>{value}</span>
  </p>
);

/** The links printed on receipts that hang out of a slot. Beside them one more keeps printing, tears off, and starts again. */
export function ReceiptFooter() {
  const box = useRef<HTMLDivElement>(null);
  const loop = useLoop(box);

  return (
    <footer className="ft rc">
      <div ref={box} className="rc-slot" data-run={loop.run || undefined}>
        <nav aria-label="Tools" className="rc-paper rc-tools">
          <h2>Tools</h2>
          <ul>
            {FOLDERS.map((f) => (
              <li key={f.id} style={shadesOf(f.id) as CSSProperties}>
                <Link href={f.href} className="rc-row" aria-label={`${f.title}, ${f.count} tools`}>
                  <f.icon aria-hidden="true" />
                  <span>{f.name}</span>
                  <i />
                  <span>{f.count}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="rc-sum">
            <Link href="/tools" className="rc-row">
              <span>All tools</span>
              <i />
              <span>{LIVE_TOOLS.length}</span>
            </Link>
            <Row name="To pay" value="0.00" />
          </div>
        </nav>
        <nav aria-label="Guides" className="rc-paper rc-guides">
          <h2>Guides</h2>
          <ul>
            {GUIDE_LIST.map((g) => (
              <li key={g.slug}>
                <Link href={guideHref(g)}>{g.title}</Link>
              </li>
            ))}
          </ul>
          <div className="rc-sum">
            <Link href={GUIDES_HREF}>All guides</Link>
          </div>
        </nav>
        <nav aria-label="LocalTab" className="rc-paper rc-pages">
          <Logo />
          <p>Every tool runs in your browser. Nothing is uploaded.</p>
          <ul>
            {PAGES.map(([name, href]) => (
              <li key={href}>
                <Link href={href}>{name}</Link>
              </li>
            ))}
          </ul>
          <Barcode />
        </nav>
        <div className="rc-live" aria-hidden="true">
          <div className="rc-paper">
            <b>Done in this tab</b>
            {JOBS.map(([from, to]) => (
              <p key={from}>
                <s>{from}</s>
                {to}
              </p>
            ))}
            <div className="rc-sum">
              <Row name="Files uploaded" value="0" />
              <Row name="Sign-ups" value="0" />
              <Row name="To pay" value="0.00" />
            </div>
            <Barcode />
          </div>
        </div>
      </div>
      <AdSlot id="footer" className="mt-10" />
      <Fine loop={loop} />
    </footer>
  );
}
