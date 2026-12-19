"use client";

import { ArrowLeftRight, Dices, Download } from "lucide-react";
import { useState } from "react";
import { Note } from "@/components/tool/creator/parts";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SelectMenu } from "@/components/ui/select-menu";
import { readable } from "@/lib/design/effects";
import { backgroundCss, type Mesh, meshSpots, meshStyle, paintMesh, type PatternId, type PatternLook, PATTERNS, patternStyle, pictureSvg, tile, tileSvg } from "@/lib/design/patterns";
import { canvasToBlob } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { svgToPng } from "@/lib/image/svg-png";
import { Section } from "@/tools/image-tools";
import { CodeOut, ColourRow, Main, Range, Settings, SwitchRow, tileButton } from "./parts";

const SIZES = [
  { value: "1920x1080", label: "Desktop, 1920 × 1080" },
  { value: "1080x1920", label: "Phone, 1080 × 1920" },
  { value: "1080x1080", label: "Square post, 1080 × 1080" },
  { value: "2560x1440", label: "Large screen, 2560 × 1440" },
];
const COLOUR_NAMES = ["First colour", "Second colour", "Third colour"];

export function Patterns() {
  const [kind, setKind] = useState<"pattern" | "soft">("pattern");
  const [id, setId] = useState<PatternId>("dots");
  const [look, setLook] = useState<PatternLook>({ bg: "#f4f1ea", fg: "#d6653a", size: 34, weight: 3, strength: 100 });
  const [mesh, setMesh] = useState<Mesh>({
    bg: "#fff6e9",
    colours: ["#ffd9a8", "#f7a8b8", "#a8c7fa"],
    spread: 60,
    at: [
      [14, 18],
      [82, 30],
      [46, 88],
    ],
  });
  const [words, setWords] = useState(true);
  const [size, setSize] = useState("1920x1080");
  const [failed, setFailed] = useState(false);
  const set = (p: Partial<PatternLook>) => setLook((l) => ({ ...l, ...p }));
  const isPattern = kind === "pattern";
  const style = isPattern ? patternStyle(id, look) : meshStyle(mesh);

  const png = async () => {
    const [w, h] = size.split("x").map(Number);
    setFailed(false);
    try {
      let blob: Blob;
      if (isPattern) blob = await svgToPng(pictureSvg(tile(id, look), look.bg, w, h), w, h);
      else {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        paintMesh(c.getContext("2d")!, mesh, w, h);
        blob = await canvasToBlob(c, "image/png");
      }
      downloadBlob(blob, `${isPattern ? id : "soft-colours"}-${size}.png`);
    } catch {
      setFailed(true);
    }
  };
  const svg = () => downloadBlob(new Blob([tileSvg(tile(id, look), look.bg)], { type: "image/svg+xml" }), `${id}-tile.svg`);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <Main label="Background">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Segmented
            label="Kind of background"
            className="w-auto min-w-60"
            value={kind}
            onChange={setKind}
            options={[
              { value: "pattern", label: "Pattern" },
              { value: "soft", label: "Soft colours" },
            ]}
          />
          <SwitchRow id="bg-words" label="Show text on it" checked={words} onChange={setWords} />
        </div>
        <div role="group" aria-label="Background preview" className="grid h-[280px] place-items-center rounded-xl border border-border p-6 text-center sm:h-[340px]" style={style}>
          {words && (
            <div className="max-w-md" style={{ color: readable(isPattern ? look.bg : mesh.bg) }}>
              <p className="text-2xl font-semibold leading-tight tracking-tight sm:text-[30px]">Will my text still read?</p>
              <p className="mt-2.5 leading-normal">Busy patterns make words hard to follow. Keep the two colours close when text goes on top.</p>
            </div>
          )}
        </div>
        {isPattern && (
          <div role="group" aria-label="Pattern" className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
            {PATTERNS.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === id} onClick={() => setId(p.id)} className={tileButton}>
                <span aria-hidden="true" className="h-12 w-full rounded-lg" style={patternStyle(p.id, { ...look, size: 22, weight: Math.min(3, look.weight), strength: 100 })} />
                {p.name}
              </button>
            ))}
          </div>
        )}
        <CodeOut title="CSS" code={backgroundCss(style)} label="Copy the CSS" />
      </Main>
      <Settings label="Background settings">
        {isPattern ? (
          <>
            <Section title="Colours">
              <ColourRow label="Background" name="Background colour" value={look.bg} onChange={(bg) => set({ bg })} />
              <ColourRow label="Pattern" name="Pattern colour" value={look.fg} onChange={(fg) => set({ fg })} />
              <Button variant="outline" onClick={() => set({ bg: look.fg, fg: look.bg })}>
                <ArrowLeftRight /> Swap the colours
              </Button>
              <Range label="Pattern strength" value={look.strength} min={5} max={100} step={5} unit="%" onChange={(strength) => set({ strength })} />
            </Section>
            <Section title="Size">
              <Range label="Spacing" value={look.size} min={10} max={120} step={2} unit="px" onChange={(s) => set({ size: s })} />
              {id !== "checks" && id !== "triangles" && <Range label="Thickness" value={look.weight} min={1} max={16} step={0.5} unit="px" onChange={(weight) => set({ weight })} />}
            </Section>
          </>
        ) : (
          <Section title="Colours">
            <ColourRow label="Background" name="Background colour" value={mesh.bg} onChange={(bg) => setMesh({ ...mesh, bg })} />
            {mesh.colours.map((c, i) => (
              <ColourRow key={COLOUR_NAMES[i]} label={COLOUR_NAMES[i]} value={c} onChange={(hex) => setMesh({ ...mesh, colours: mesh.colours.map((x, n) => (n === i ? hex : x)) })} />
            ))}
            <Range label="Spread" value={mesh.spread} min={25} max={90} unit="%" onChange={(spread) => setMesh({ ...mesh, spread })} />
            <Button variant="outline" onClick={() => setMesh({ ...mesh, at: meshSpots(mesh.colours.length) })}>
              <Dices /> Move the colours
            </Button>
          </Section>
        )}
        <Section title="Download">
          <SelectMenu label="Picture size" value={size} onChange={setSize} items={SIZES} />
          <Button size="lg" onClick={png}>
            <Download /> Download PNG
          </Button>
          {isPattern && (
            <Button variant="outline" onClick={svg}>
              <Download /> Download SVG tile
            </Button>
          )}
          {failed && <Note tone="warn">Your browser couldn&apos;t make this picture. Try a smaller size.</Note>}
        </Section>
      </Settings>
    </div>
  );
}
