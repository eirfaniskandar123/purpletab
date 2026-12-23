import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GUIDE_LIST, GUIDES_LINE, getGuide } from "@/guides/list";
import { LOGO_L, LOGO_TAB } from "@/lib/logo";
import { SITE_NAME } from "@/lib/site";
import { TOOLS, getTool } from "@/tools/registry";

/** Share images (1200 × 630) for links posted on WhatsApp, X, Facebook, Slack and others. Built once at deploy time. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  // Each image is saved as a .png file, so the host sends it as an image.
  return [{ slug: "home.png" }, { slug: "guides.png" }, ...GUIDE_LIST.map((g) => ({ slug: `guide-${g.slug}.png` })), ...TOOLS.map((t) => ({ slug: `${t.slug}.png` }))];
}

/** The dark carbon look from globals.css, written out: share images can't read CSS variables. */
const INK = "#f4f5f7";
const MUTED = "#a3a9b3";
const ORANGE = "#ff6b2c";
/** Onest, the site's font. Share images need it as a WOFF file, so it comes from npm and is only read while building. */
const onest = (weight: 400 | 600) => ({
  name: "Onest",
  weight,
  data: readFileSync(join(process.cwd(), `node_modules/@fontsource/onest/files/onest-latin-${weight}-normal.woff`)),
});
const chip = { display: "flex", padding: "8px 18px", borderRadius: 999, background: "#1a1d23", border: "1px solid #2e333c" } as const;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = slug.replace(/\.png$/, "");
  const tool = getTool(name);
  const guide = name === "guides" ? { title: "Guides", line: GUIDES_LINE } : getGuide(name.replace(/^guide-/, ""));
  const title = tool ? tool.name : guide ? guide.title : "Free tools that work right here in this tab";
  const text = tool ? tool.short : guide ? guide.line : "Compress, convert and edit images, PDFs and more. Your files never leave your device.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px 56px",
          backgroundColor: "#0f1115",
          borderTop: `10px solid ${ORANGE}`,
          color: INK,
          fontFamily: "Onest",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="68" height="68" viewBox="0 0 32 32">
            <path d={LOGO_L.d} fill="none" stroke={INK} strokeWidth={LOGO_L.width} strokeLinecap="round" strokeLinejoin="round" />
            <rect x={LOGO_TAB.x} y={LOGO_TAB.y} width={LOGO_TAB.size} height={LOGO_TAB.size} rx={LOGO_TAB.radius} fill={ORANGE} />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 600, letterSpacing: -1.3 }}>{SITE_NAME}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <span style={{ fontSize: tool ? 84 : 76, fontWeight: 600, lineHeight: 1.08, letterSpacing: -2, textWrap: "balance" }}>{title}</span>
          <span style={{ fontSize: 34, color: MUTED, lineHeight: 1.3, maxWidth: 980, textWrap: "balance" }}>{text}</span>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 26, color: MUTED }}>
          <span style={chip}>Free</span>
          <span style={chip}>Runs in your browser</span>
          <span style={chip}>Files never uploaded</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: [onest(400), onest(600)] },
  );
}
