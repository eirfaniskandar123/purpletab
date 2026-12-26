import type { Metadata } from "next";
import Link from "next/link";
import { DESIGNS, type Kind, KINDS, toolsOf, TRY } from "@/components/tool/ideas/kinds";
import { getTool } from "@/tools/registry";
import "@/components/tool/ideas/ideas.css";

/** For the preview only: how the tools work, and the designs for each kind. */
export const metadata: Metadata = { title: "Tool pages, designs to compare", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="ti-index">
      <h1>Tool pages by how the tool works</h1>
      {(Object.keys(KINDS) as Kind[]).map((k) => (
        <section key={k}>
          <h2>
            {KINDS[k].name} <span>{toolsOf(k).length} tools</span>
          </h2>
          <p>{KINDS[k].line}</p>
          <div className="ti-index-links">
            {DESIGNS[k].map(([id, label]) => (
              <Link key={id} href={`/tool-ideas/${id}/${TRY[k][0][0]}`}>
                {label}
              </Link>
            ))}
          </div>
          <p className="ti-index-tools">
            {toolsOf(k)
              .map((s) => getTool(s)!.name)
              .join(", ")}
          </p>
        </section>
      ))}
    </div>
  );
}
