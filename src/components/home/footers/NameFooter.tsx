"use client";

import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { GUIDE_LIST, guideHref, GUIDES_HREF } from "@/guides/list";
import { FOLDERS, KIND, shadesOf } from "../folders";
import type { PaperId } from "../loose";
import { PaperArt, PAPERS } from "../papers";
import { Fine, LinkList, PAGES, useLoop } from "./parts";
import "./footers.css";

/** The name, one letter on each folder. On phones it breaks after "Local". */
const ROWS = [
  [["L", "image"], ["o", "pdf"], ["c", "creator"], ["a", "ai"], ["l", "design"]],
  [["T", "data"], ["a", "bootstrap"], ["b", "media"]],
];
/** What the paper is on each hop. It changes in every folder it lands in. */
const HOPS: [PaperId, string][] = [
  ["photo", "image"],
  ["sign", "pdf"],
  ["post", "creator"],
  ["scan", "ai"],
  ["swatches", "design"],
  ["grid", "data"],
  ["ui", "bootstrap"],
  ["film", "media"],
  ["cite", "research"],
];

const Hop = ({ n, from, twin }: { n: number; from: number; twin?: boolean }) => {
  const [id, kind] = HOPS[n];
  const [w, h] = PAPERS[id].size;
  return (
    <div className={twin ? "nf-hop nf-twin" : "nf-hop"} style={{ "--from": from, "--n": n, "--wide": Math.sqrt(w / h).toFixed(3), "--kind": KIND[kind], "--turn": n % 2 ? "-14deg" : "12deg" } as CSSProperties}>
      <div>
        <PaperArt id={id} />
      </div>
    </div>
  );
};

/** The name in folders. A paper hops from one letter to the next, and comes out of each as something else. */
export function NameFooter() {
  const box = useRef<HTMLDivElement>(null);
  const loop = useLoop(box);
  const [on, setOn] = useState<string>();

  return (
    <footer className="ft nf" style={{ "--kind": on && KIND[on] } as CSSProperties} data-on={on && ""}>
      <AdSlot id="footer" className="mt-10" />
      <div className="nf-top">
        <nav aria-label="Tools" className="nf-tools" onPointerLeave={() => setOn(undefined)}>
          <h2>Tools</h2>
          <ul>
            {FOLDERS.map((f) => (
              <li key={f.id} style={shadesOf(f.id) as CSSProperties}>
                <Link href={f.href} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(f.id)}>
                  {f.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <LinkList title="Guides" links={[...GUIDE_LIST.map((g) => [g.title, guideHref(g)]), ["All guides", GUIDES_HREF]]} />
        <LinkList title="LocalTab" links={PAGES} />
      </div>
      <div ref={box} className="nf-name" data-run={loop.run || undefined} aria-hidden="true" onPointerLeave={() => setOn(undefined)}>
        {ROWS.map((row, r) => (
          <div key={r} className="nf-row" style={{ "--of": row.length } as CSSProperties}>
            {row.map(([letter, id], i) => (
              <div key={id} className="nf-folder" data-up={on === id || undefined} style={{ ...shadesOf(id), "--n": r * 5 + i } as CSSProperties} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(id)}>
                <div className="nf-back" />
                <div className="nf-front">{letter}</div>
              </div>
            ))}
            {/* From outside the row to its first letter, and out again after its last. Side by side, the rows share that one. */}
            {row.map((_, i) => (
              <Hop key={i} n={r * 5 + i} from={i - 1} twin={r === 1 && i === 0} />
            ))}
            <Hop n={r * 5 + row.length} from={row.length - 1} />
          </div>
        ))}
      </div>
      <Fine loop={loop} />
    </footer>
  );
}
