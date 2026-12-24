import type { CSSProperties, ReactNode } from "react";
import { KIND, shadesOf } from "../folders";
import type { PaperId } from "../loose";
import { PaperArt, PAPERS } from "../papers";

const TURNS: [PaperId, string][] = [
  ["photo", "image"],
  ["sign", "pdf"],
  ["grid", "data"],
  ["film", "media"],
];

/** A folder with a paper in it. On each turn the paper goes in, and the next one comes out in another colour. */
export function PaperFolder({ turn, children }: { turn: number; children: ReactNode }) {
  const now = turn % TURNS.length;
  return (
    <div className="ff-folder" style={shadesOf(TURNS[now][1]) as CSSProperties} aria-hidden="true">
      <div className="ff-back" />
      {TURNS.map(([id, kind], i) => (
        <div key={id} className="ff-paper" data-out={i === now || undefined} style={{ "--kind": KIND[kind], "--wide": Math.sqrt(PAPERS[id].size[0] / PAPERS[id].size[1]).toFixed(3), "--lean": `${[-5, 4, -3, 6][i]}deg` } as CSSProperties}>
          <PaperArt id={id} />
        </div>
      ))}
      <div className="ff-front">{children}</div>
    </div>
  );
}
