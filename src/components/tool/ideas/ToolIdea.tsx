import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ART } from "@/components/folder/art";
import { Ground } from "@/components/folder/Ground";
import { HomeBar } from "@/components/home/HomeBar";
import { HomeFooter } from "@/components/home/HomeFooter";
import { shadesOf } from "@/components/home/shades";
import { guideHref, guidesFor } from "@/guides/list";
import { getTool, type ToolDef } from "@/tools/registry";
import { liveItemsOf, sectionOfHref } from "@/tools/sections";
import { ToolGuide } from "../ToolGuide";
import { AtHand, Here } from "./AtHand";
import "@/components/folder/folder-page.css";
import "./ideas.css";

export const DESIGNS = [
  ["folder", "1 Folder"],
  ["tabs", "2 Tabs"],
  ["split", "3 Split"],
] as const;
export type Design = (typeof DESIGNS)[number][0];
export const TRY = [
  ["compress-image", "Compress image"],
  ["merge-pdf", "Merge PDF"],
  ["qr-code-generator", "QR code"],
  ["flowchart-maker", "Flowchart"],
] as const;

/** A tool page in one of the designs. The tool itself is the same in all of them. */
export function ToolIdea({ design, slug, children }: { design: Design; slug: string; children: ReactNode }) {
  const tool = getTool(slug)!;
  const section = sectionOfHref(`/${slug}`)!;
  const live = liveItemsOf(section).map((i) => i.href);
  const near = section.groups.find((g) => g.items.some((i) => i.href === `/${slug}`))!.items.filter((i) => live.includes(i.href));
  const names = (
    <nav aria-label="Tools like this one" className="ti-near">
      <Here />
      {near.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.href === `/${slug}` ? "page" : undefined}>
          {i.name}
        </Link>
      ))}
    </nav>
  );
  const back = (
    <Link href={section.href} className="ti-back">
      <ArrowLeft aria-hidden="true" />
      {section.title}
    </Link>
  );
  const head = (
    <div className="ti-head">
      <h1>{tool.name}</h1>
      <p>{tool.short}</p>
    </div>
  );
  const art = (
    <div className="ti-art fp-art fp-play" aria-hidden="true">
      {ART[slug]}
    </div>
  );
  const work = <AtHand>{children}</AtHand>;

  return (
    <>
      <nav aria-label="Designs to compare" className="ti-switch">
        <span>
          {DESIGNS.map(([id, label]) => (
            <Link key={id} href={`/tool-ideas/${id}/${slug}`} aria-current={id === design ? "page" : undefined}>
              {label}
            </Link>
          ))}
          <Link href={`/${slug}`}>Now</Link>
        </span>
        <span>
          {TRY.map(([id, label]) => (
            <Link key={id} href={`/tool-ideas/${design}/${id}`} aria-current={id === slug ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </span>
      </nav>
      <div className="ti-page">
        <HomeBar />
        <main id="main" className="fp" style={shadesOf(section.id) as CSSProperties}>
          <div className={`fp-top ti ti-${design}`}>
            <Ground id={section.id} />
            {design === "folder" && (
              <>
                {head}
                <div className="ti-box">
                  {back}
                  <div className="ti-paper">
                    {art}
                    {work}
                  </div>
                  <div className="ti-flap" aria-hidden="true">
                    Your files stay on your device.
                  </div>
                </div>
              </>
            )}
            {design === "tabs" && (
              <>
                <div className="ti-row">
                  {back}
                  {names}
                </div>
                <div className="ti-body">
                  {head}
                  <div className="ti-sheet">
                    {art}
                    {work}
                  </div>
                </div>
              </>
            )}
            {design === "split" && (
              <div className="ti-cols">
                <div className="ti-side">
                  {back}
                  {head}
                  {names}
                </div>
                <div className="ti-stage">
                  <div className="ti-frame" aria-hidden="true">
                    <div className="fp-art fp-play">{ART[slug]}</div>
                  </div>
                  <div className="ti-front">{work}</div>
                </div>
              </div>
            )}
          </div>
          <Help tool={tool} slug={slug} />
        </main>
        <HomeFooter />
      </div>
    </>
  );
}

/** The help below the tool, the same in every design. */
function Help({ tool, slug }: { tool: ToolDef; slug: string }) {
  const guides = guidesFor(slug);
  const next = (tool.next ?? []).map(getTool).filter((t): t is ToolDef => t?.status === "live" && !!ART[t.slug]);
  return (
    <>
      <div className="fp-sec fp-two">
        <section>
          <h2>How to use it</h2>
          <ol className="ti-steps">
            {tool.howTo?.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
        <section>
          <h2>About {tool.name}</h2>
          <div className="ti-about">
            {tool.details?.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      </div>
      <div className="fp-help">
        <ToolGuide slug={slug} />
      </div>
      <div className="fp-sec fp-two">
        {guides.length > 0 && (
          <section>
            <h2>{guides.length > 1 ? "Guides" : "Guide"}</h2>
            <div className="fp-list">
              {guides.map((g) => (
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
        {tool.faq && (
          <section>
            <h2>Questions</h2>
            <div className="fp-list">
              {tool.faq.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>
                    {f.q}
                    <Plus aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
      {next.length > 0 && (
        <section className="fp-sec">
          <h2>Useful next</h2>
          <div className="ti-next">
            {next.slice(0, 4).map((t) => (
              <Link key={t.slug} href={`/${t.slug}`}>
                <span className="fp-art" aria-hidden="true">
                  {ART[t.slug]}
                </span>
                <b>{t.name}</b>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
