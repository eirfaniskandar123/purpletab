"use client";

import { Download, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Field, Note } from "@/components/tool/creator/parts";
import { checkImage, refusedText } from "@/components/tool/file-check";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { type Card, CARD_H, CARD_W, type CardLayout, cardNotes, cardTags, drawCard, type Fitted, hasPicture, siteName } from "@/lib/design/og-card";
import { plantPicture, siteFontReady } from "@/lib/design/samples";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { Block, CodeOut, ColourRow, Main, Range, Settings } from "./parts";
import { useFiles } from "./use-files";

const START: Card = {
  layout: "text",
  title: "How we cut our delivery time in half",
  small: "Company news",
  site: "cornerplants.example",
  description: "Three small changes, and what we'd do differently next time.",
  fill: "blend",
  bg: "#12372a",
  bg2: "#1f7a45",
  ink: "#ffffff",
  accent: "#ffd166",
  size: 100,
};
const LAYOUTS: { id: CardLayout; name: string }[] = [
  { id: "text", name: "Text" },
  { id: "centre", name: "Centred" },
  { id: "beside", name: "Picture beside" },
  { id: "behind", name: "Picture behind" },
];
const MAX_BYTES = 50 * 1024 * 1024;

/** A tiny drawing of a layout, for its button. */
function Mini({ id }: { id: CardLayout }) {
  const bar = cn("block h-1.5 rounded-full", id === "behind" ? "bg-white" : "bg-foreground");
  return (
    <span
      aria-hidden="true"
      className={cn("flex h-12 w-full flex-col justify-center gap-1.5 rounded-lg bg-accent px-3", id === "centre" && "items-center", id === "behind" && "justify-end pb-2")}
      style={id === "beside" ? { background: "linear-gradient(to right, var(--accent) 60%, var(--input) 60%)" } : id === "behind" ? { background: "linear-gradient(160deg,#e9b872,#2f8f57 55%,#12372a)" } : undefined}
    >
      <span className={cn(bar, id === "beside" ? "w-2/5" : "w-3/5")} />
      <span className={cn(bar, id === "beside" ? "w-1/4" : "w-2/5")} />
    </span>
  );
}

export function LinkPreview() {
  const [card, setCard] = useState<Card>(START);
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [see, setSee] = useState<"full" | "chat" | "feed">("full");
  const [ready, setReady] = useState(false);
  const [fitted, setFitted] = useState<Fitted | null>(null);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef(0);
  const set = (p: Partial<Card>) => setCard((c) => ({ ...c, ...p }));

  const picture = hasPicture(card.layout);
  // A photo makes a heavy PNG, and some apps skip pictures that are too big.
  const ext = picture ? "jpg" : "png";
  const file = `link-preview.${ext}`;

  useEffect(() => {
    let alive = true;
    siteFontReady().then(() => {
      if (!alive) return;
      setPhoto((p) => p ?? plantPicture());
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const x = canvas.current?.getContext("2d");
    if (ready && x) setFitted(drawCard(x, card, photo));
  }, [ready, card, photo, see]);

  const take = async ([f]: File[]) => {
    const me = ++run.current;
    setError("");
    if (f.size > MAX_BYTES) return setError(`${f.name} is too big. The limit is 50 MB.`);
    try {
      const v = await checkImage(f, STILL_IMAGES);
      if (!v.ok) return setError(refusedText(v, STILL_IMAGES));
      const c = await fileToCanvas(v.file, 2400);
      if (me !== run.current) return;
      setPhoto(c);
      setCard((s) => (hasPicture(s.layout) ? s : { ...s, layout: "beside" }));
    } catch {
      if (me === run.current) setError(`${f.name} couldn't be opened as a picture.`);
    }
  };
  const { open, input } = useFiles({ accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","), onFiles: take });
  useHandoff(take);

  const save = async () => {
    if (canvas.current) downloadBlob(await canvasToBlob(canvas.current, picture ? "image/jpeg" : "image/png", picture ? 0.9 : undefined), file);
  };

  const view = <canvas ref={canvas} width={CARD_W} height={CARD_H} role="img" aria-label={`Link preview picture: ${card.title}`} className={cn("block h-auto w-full", see === "full" && "rounded-xl")} />;
  const words = (
    <div className="px-3 pb-3.5 pt-2.5">
      <p className="truncate text-[12.5px] text-muted-foreground">{siteName(card.site)}</p>
      <p className="text-[15px] font-semibold leading-snug wrap-anywhere">{card.title}</p>
      <p className="mt-0.5 text-[13.5px] leading-snug text-muted-foreground wrap-anywhere">{card.description}</p>
    </div>
  );

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Link preview">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Show"
            className="w-auto min-w-72"
            value={see}
            onChange={setSee}
            options={[
              { value: "full", label: "Full size" },
              { value: "chat", label: "In a chat" },
              { value: "feed", label: "In a feed" },
            ]}
          />
          <Button onClick={save} disabled={!ready}>
            <Download /> Download {ext.toUpperCase()}
          </Button>
        </div>
        {error && (
          <div role="alert">
            <Note tone="warn">{error}</Note>
          </div>
        )}
        {see === "full" && view}
        {see === "chat" && (
          <div className="flex flex-col gap-3 rounded-xl bg-muted p-4 sm:p-6">
            <div className="w-[min(360px,92%)] rounded-2xl rounded-bl-md bg-card p-2">
              <div className="overflow-hidden rounded-xl bg-muted">
                {view}
                {words}
              </div>
              <p className="px-1.5 pb-1 pt-2 text-[15px]">Have a look at this one</p>
            </div>
            <p className="self-end rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-[15px] text-background">Nice, reading it now</p>
          </div>
        )}
        {see === "feed" && (
          <div className="grid justify-items-center rounded-xl bg-muted p-4 sm:p-6">
            <div className="w-full max-w-[500px] overflow-hidden rounded-2xl border border-border bg-card">
              <div aria-hidden="true" className="flex flex-col gap-2 px-4 pb-4 pt-4">
                <div className="mb-1.5 flex items-center gap-3">
                  <span className="size-10 rounded-full bg-accent" />
                  <span className="flex flex-col gap-2">
                    <span className="h-2 w-32 rounded-full bg-accent" />
                    <span className="h-2 w-20 rounded-full bg-accent" />
                  </span>
                </div>
                <span className="h-2 rounded-full bg-accent" />
                <span className="h-2 w-1/2 rounded-full bg-accent" />
              </div>
              {view}
              {words}
            </div>
          </div>
        )}
        {fitted &&
          cardNotes(card, fitted).map((n) => (
            <Note key={n} tone="warn">
              {n}
            </Note>
          ))}
        <CodeOut title="Tags for your page's head" code={cardTags(card, file)} label="Copy the tags" />
        <p className="-mt-2 text-[13px] leading-relaxed text-muted-foreground">Upload the picture to your site first, then check that the address in og:image opens it.</p>
      </Main>

      <Settings label="Picture settings">
        <Section title="Layout">
          <div role="group" aria-label="Layout" className="grid grid-cols-2 gap-2.5">
            {LAYOUTS.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={card.layout === l.id}
                onClick={() => set({ layout: l.id })}
                className="flex flex-col items-center gap-2 rounded-xl border border-border px-2 pb-2.5 pt-2 text-[13px] font-medium transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
              >
                <Mini id={l.id} />
                {l.name}
              </button>
            ))}
          </div>
          {picture && (
            <Button variant="outline" onClick={open}>
              <ImageIcon /> Choose a picture
            </Button>
          )}
        </Section>
        <Section title="Words">
          <Field id="lp-title" label="Title">
            <Textarea id="lp-title" rows={2} maxLength={200} value={card.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, " ") })} className="min-h-16 font-sans" />
          </Field>
          <Field id="lp-small" label="Small line above">
            <Input id="lp-small" maxLength={80} value={card.small} onChange={(e) => set({ small: e.target.value })} />
          </Field>
          <Field id="lp-site" label="Your site">
            <Input id="lp-site" maxLength={120} value={card.site} spellCheck={false} onChange={(e) => set({ site: e.target.value })} />
          </Field>
          <Field id="lp-desc" label="Description" hint="Goes in the tags. It isn't on the picture.">
            <Textarea id="lp-desc" rows={2} maxLength={300} value={card.description} onChange={(e) => set({ description: e.target.value.replace(/\n/g, " ") })} className="min-h-16 font-sans" />
          </Field>
          <Range label="Title size" value={card.size} min={50} max={110} step={5} unit="%" onChange={(size) => set({ size })} />
        </Section>
        <Section title="Colours">
          {card.layout !== "behind" && (
            <>
              <Segmented
                label="Background"
                value={card.fill}
                onChange={(fill) => set({ fill })}
                options={[
                  { value: "plain", label: "Plain" },
                  { value: "blend", label: "Blend" },
                  { value: "dots", label: "Dots" },
                ]}
              />
              <ColourRow label="Background" name="Background colour" value={card.bg} onChange={(bg) => set({ bg })} />
              {card.fill !== "plain" && <ColourRow label={card.fill === "dots" ? "Dots" : "Second"} name={card.fill === "dots" ? "Dots colour" : "Second colour"} value={card.bg2} onChange={(bg2) => set({ bg2 })} />}
              <ColourRow label="Title" name="Title colour" value={card.ink} onChange={(ink) => set({ ink })} />
            </>
          )}
          <ColourRow label="Small line" name="Small line colour" value={card.accent} onChange={(accent) => set({ accent })} />
        </Section>
        <Block>
          <p className="text-[13px] leading-relaxed text-muted-foreground">The picture is 1200 × 630, the size most apps ask for. With a photo it&apos;s saved as a JPG, so it stays light.</p>
        </Block>
      </Settings>
    </div>
  );
}
