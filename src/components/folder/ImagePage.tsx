import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { shadesOf } from "@/components/home/shades";
import { faqOf, GUIDE, RELATED } from "@/components/site/section-text";
import { Ad } from "@/components/site/SectionPage";
import { getGuide, guideHref } from "@/guides/list";
import { liveItemsOf, sectionById } from "@/tools/sections";
import { ImageFolder } from "./ImageFolder";
import "./folder-page.css";

const GUIDES = ["photos-for-online-forms", "remove-private-details", "phone-photos-to-pdf"].map((slug) => getGuide(slug)!);

/** The Image tools page: the open Image folder with a paper for each tool, and some help below it. */
export function ImagePage({ children = <ImageFolder /> }: { children?: ReactNode }) {
  const formats = GUIDE.image!;
  return (
    <>
      <HomeBar />
      <main id="main" className="fp" style={shadesOf("image") as CSSProperties}>
        {children}
        <div className="fp-ad">
          <Ad />
        </div>

        <section className="fp-sec">
          <h2>{formats.h}</h2>
          <p>{formats.p}</p>
          <ul className="fp-formats">
            {formats.rows!.map(([name, best, know]) => (
              <li key={name}>
                <b>{name}</b>
                <span>{best}</span>
                <span>{know}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="fp-sec fp-two">
          <section>
            <h2>Guides</h2>
            <div className="fp-list">
              {GUIDES.map((g) => (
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
          <section>
            <h2>Questions</h2>
            <div className="fp-list">
              {faqOf("image").map(([q, a], i) => (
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
        </div>

        <section className="fp-sec">
          <h2>Open another folder</h2>
          <div className="fp-next">
            {RELATED.image!.map((id) => {
              const s = sectionById(id)!;
              const count = liveItemsOf(s).length;
              return (
                <Link key={id} href={s.href} aria-label={`${s.title}, ${count} tools`} style={shadesOf(id) as CSSProperties}>
                  <i className="fp-next-back" />
                  <i className="fp-next-sheet" />
                  <i className="fp-next-sheet" />
                  <i className="fp-next-front" />
                  <em>{count}</em>
                  <b>{s.title}</b>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
      <HomeFooter />
    </>
  );
}
