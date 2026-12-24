import { BookOpen } from "lucide-react";
import type { CSSProperties } from "react";
import { LogoMark } from "@/components/site/Logo";
import { GUIDES_LINE } from "@/guides/list";
import { FOLDERS, KIND } from "./folders";
import type { PaperId } from "./loose";
import { papersOf } from "./loose";
import { PaperArt, PAPERS } from "./papers";
import { shadesOf } from "./shades";

const GUIDES = { title: "Guides", icon: BookOpen, line: GUIDES_LINE };
const GUIDE_PAPERS: PaperId[] = ["page", "cite", "type"];
const LEAN = [-6, 3, 7];

/** The folder beside the names in the menu. It turns into the section that is pointed at. For show only: the names are the links. */
export function MenuFolder({ id }: { id: string | null }) {
  const f = id === "guides" ? GUIDES : FOLDERS.find((x) => x.id === id);
  const papers = !id || !f ? [] : id === "guides" ? GUIDE_PAPERS : papersOf(id).slice(0, 3);
  return (
    <div className="menu-side" data-open={!!f || undefined} aria-hidden="true" style={{ ...shadesOf(f && id ? id : "guides"), "--kind": (id && KIND[id]) || "#6b7480" } as CSSProperties}>
      <div className="ms-back" />
      {papers.map((p, n) => (
        <div key={`${id}-${p}`} className="ms-paper" style={{ "--n": n, "--lean": `${LEAN[n]}deg`, "--wide": Math.sqrt(PAPERS[p].size[0] / PAPERS[p].size[1]).toFixed(3) } as CSSProperties}>
          <PaperArt id={p} />
        </div>
      ))}
      <div className="ms-front">
        {f ? <f.icon /> : <LogoMark size={56} />}
        <b>{f ? f.title : "Find your tool"}</b>
        <span>{f ? f.line : "Point at a name to see what is inside."}</span>
      </div>
    </div>
  );
}
