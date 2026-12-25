import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { shadesOf } from "@/components/home/shades";
import { Ad } from "@/components/site/Ad";
import { getGuide, guideHref } from "@/guides/list";
import { FolderNames } from "./FolderNames";
import { type FolderId, folderHelp, folderView } from "./folders";
import "./folder-page.css";

/** A section's page: the names of its tools beside one picture in a folder, and some help below them. `children` is help of its own. */
export function FolderPage({ id, children }: { id: FolderId; children?: ReactNode }) {
  const view = folderView(id);
  const { which, guides, questions, next } = folderHelp(id);
  const tools = view.columns.flat().flatMap((g) => g.tools);
  return (
    <>
      <HomeBar />
      <main id="main" className="fp" style={shadesOf(id) as CSSProperties}>
        <FolderNames view={view} />
        <div className="fp-ad">
          <Ad />
        </div>

        {which && (
          <section className="fp-sec">
            <h2>{which.h}</h2>
            <p>{which.p}</p>
            <ul className={`fp-which${which.formats ? " fp-formats" : ""}`}>
              {which.rows.map(([name, best, know]) => {
                const tool = tools.find((t) => t.name === name);
                return (
                  <li key={name}>
                    <b>{tool ? <Link href={`/${tool.slug}`}>{name}</Link> : name}</b>
                    <span>{best}</span>
                    <span>{know}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {children}

        {(guides.length > 0 || questions.length > 0) && (
          <div className="fp-sec fp-two">
            {guides.length > 0 && (
              <section>
                <h2>{guides.length > 1 ? "Guides" : "Guide"}</h2>
                <div className="fp-list">
                  {guides
                    .map((slug) => getGuide(slug)!)
                    .map((g) => (
                      <Link key={g.slug} href={guideHref(g)}>
                        <div>
                          {g.title}
                          <span>{g.line}</span>
                        </div>
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    ))}
                </div>
              </section>
            )}
            {questions.length > 0 && (
              <section>
                <h2>Questions</h2>
                <div className="fp-list">
                  {questions.map(([q, a], i) => (
                    <details key={q} open={i === 0}>
                      <summary>
                        {q}
                        <Plus aria-hidden="true" />
                      </summary>
                      <p>{a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <section className="fp-sec">
          <h2>Open another folder</h2>
          <div className="fp-next">
            {next.map((f) => (
              <Link key={f.id} href={f.href} aria-label={f.id === "bootstrap" ? undefined : `${f.title}, ${f.count} tools`} style={shadesOf(f.id) as CSSProperties}>
                <i className="fp-next-back" />
                <i className="fp-next-sheet" />
                <i className="fp-next-sheet" />
                <i className="fp-next-front" />
                {/* Bootstrap+ holds components, so a number of tools says little. */}
                {f.id !== "bootstrap" && <em>{f.count}</em>}
                <b>{f.title}</b>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <HomeFooter />
    </>
  );
}
