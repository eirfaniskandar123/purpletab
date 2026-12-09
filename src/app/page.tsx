import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BuilderPanel } from "@/components/home/BuilderPanel";
import { KitCells, PrivacyCells, StackCells, ToolGroupCells } from "@/components/home/Cells";
import { Faq } from "@/components/home/Faq";
import { Hairline } from "@/components/home/Hairline";
import { HeroPick } from "@/components/home/HeroPick";
import { HomeTheme } from "@/components/home/HomeTheme";
import { IconGrid } from "@/components/home/IconGrid";
import { RecentTools } from "@/components/home/RecentTools";
import { Wall } from "@/components/home/Wall";
import { stagger } from "@/lib/motion";
import { PHOSPHOR_LIBRARY } from "@/lib/icons/phosphor-meta";
import { UI_COMPONENTS } from "@/lib/ui-theme/components";
import { TOOLS } from "@/tools/registry";

const IMAGE_TOOLS = TOOLS.filter((t) => t.category !== "code").length;
const COMPONENTS = UI_COMPONENTS.length;
const ICONS = `${(Math.floor(PHOSPHOR_LIBRARY.count / 100) * 100).toLocaleString("en")}+`;

/** The home page: a ruled grid that shows real tools and components instead of describing them. */
export default function Home() {
  return (
    <HomeTheme>
      <div className="frame">
        <header className="sec hero">
          <span style={stagger(0)} className="tag enter">
            <i aria-hidden="true" />
            Free · runs in your browser · no sign-up
          </span>
          <h1 style={stagger(1)} className="enter">
            Tools for your images. <em>A design kit</em> for your app.
          </h1>
          <p style={stagger(2)} className="sub enter">
            <b>{IMAGE_TOOLS} tools</b>, <b>{COMPONENTS} components</b> and <b>{ICONS} icons</b>. Make photos smaller, change formats and clean them up without uploading anything.
            Building an app? Make your theme once, then copy components that already match it.
          </p>
          <div style={stagger(3)} className="btns enter">
            <HeroPick />
            <Link href="/theme-builder" className="pill">
              Open Theme Builder
            </Link>
          </div>
          <p style={stagger(4)} className="fine enter">
            Files stay on your device. No watermark, no account.
          </p>
        </header>

        <Wall />
        <RecentTools />

        <section id="tools" aria-labelledby="tools-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="tools-heading">{IMAGE_TOOLS} free image tools</h2>
              <p>
                From <b>compressing</b> and <b>converting</b> to <b>removing a background</b>. Each one runs in your browser, so nothing is uploaded.
              </p>
            </div>
            <Link href="/tools" className="pill sm">
              Browse all tools <ArrowRight className="i" aria-hidden="true" />
            </Link>
          </div>
          <ToolGroupCells />
        </section>

        <section id="kit" aria-labelledby="kit-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="kit-heading">{COMPONENTS} components that follow your theme</h2>
              <p>
                <b>Buttons</b>, <b>forms</b>, <b>tables</b>, <b>charts</b> and a <b>data table</b> for Bootstrap. Copy each one as a Blade component or as plain HTML.
              </p>
            </div>
            <Link href="/components" className="pill sm">
              Browse components <ArrowRight className="i" aria-hidden="true" />
            </Link>
          </div>
          <KitCells />
        </section>

        <section id="theme" aria-labelledby="theme-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="theme-heading">Make your theme in six steps</h2>
              <p>
                Choose your <b>colours</b>, <b>text</b>, <b>shape</b> and <b>motion</b> and see a live preview. You download one <b>ui.css</b> file.
              </p>
            </div>
            <Link href="/theme-builder" className="pill sm p">
              Open Theme Builder <ArrowRight className="i" aria-hidden="true" />
            </Link>
          </div>
          <BuilderPanel />
        </section>

        <section id="icons" aria-labelledby="icons-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="icons-heading">{ICONS} icons</h2>
              <p>
                Phosphor icons to copy as <b>SVG</b>, <b>HTML</b> or <b>Blade</b>. Click one to copy it.
              </p>
            </div>
            <Link href="/icons" className="pill sm">
              Browse icons <ArrowRight className="i" aria-hidden="true" />
            </Link>
          </div>
          <IconGrid />
        </section>

        <section aria-labelledby="stack-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="stack-heading">Works with the stack you have</h2>
              <p>
                The kit only adds <b>--ui-*</b> variables and <b>ui-</b> classes, so your existing pages stay as they are.
              </p>
            </div>
          </div>
          <StackCells />
        </section>

        <section aria-labelledby="private-heading" className="sec flush">
          <div className="sh">
            <div>
              <h2 id="private-heading">Private by design</h2>
              <p>There is no server step. Your images never leave your device.</p>
            </div>
          </div>
          <PrivacyCells />
        </section>

        <section aria-labelledby="faq-heading" className="sec">
          <div className="faqw">
            <div>
              <h2 id="faq-heading" className="h2">
                Questions
              </h2>
              <p style={{ marginTop: 12, color: "var(--h-muted)" }}>Short answers before you start.</p>
            </div>
            <Faq />
          </div>
        </section>

        <section aria-labelledby="cta-heading" className="sec cta">
          <Hairline name="compress" size={72} />
          <h2 id="cta-heading">Pick a tool and get it done.</h2>
          <p>Free, private and quick. Or make a theme for your next app.</p>
          <div className="btns">
            <HeroPick />
            <Link href="/theme-builder" className="pill">
              Open Theme Builder
            </Link>
          </div>
        </section>
      </div>
    </HomeTheme>
  );
}
