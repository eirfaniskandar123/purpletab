"use client";

import { Download, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColourField } from "@/components/ui/colour-picker";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { downloadBlob } from "@/lib/image/process";
import { takeTextFor } from "@/lib/store/handoff";
import { type Ecc, qrCanvas, qrMatrix, qrSvg, wifiText } from "@/lib/text/qr";
import { contrast } from "@/lib/ui-theme/scale";
import { Section } from "@/tools/image-tools";

type Kind = "text" | "wifi";
type Security = "WPA" | "WEP" | "nopass";

const ECC: { value: Ecc; label: string; hint: string }[] = [
  { value: "L", label: "Low", hint: "Smallest code. Fine on a screen or clean paper." },
  { value: "M", label: "Medium", hint: "A good default. Still scans with a little damage." },
  { value: "Q", label: "High", hint: "For stickers and print that may get scuffed." },
  { value: "H", label: "Highest", hint: "Scans even when part of it is covered or worn." },
];
const SIZES = ["512", "1024", "2048"] as const;
/** Tools that make the link to put in a code. */
const LINK_TOOLS = [
  ["/whatsapp-link", "WhatsApp chat"],
  ["/email-sms-link", "email or text message"],
  ["/utm-builder", "link with UTM tags"],
  ["/link-cleaner", "clean link"],
  ["/calendar-event", "calendar event"],
] as const;

export function QrGenerator() {
  const [kind, setKind] = useState<Kind>("text");
  const [text, setText] = useState("https://example.com");
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState<Security>("WPA");
  const [hidden, setHidden] = useState(false);
  const [ecc, setEcc] = useState<Ecc>("M");
  const [fg, setFg] = useState("#111111");
  const [bg, setBg] = useState("#ffffff");
  const [size, setSize] = useState<(typeof SIZES)[number]>("1024");

  // A link sent from a link tool ("Make a QR code").
  useEffect(() => {
    const t = takeTextFor("qr-code-generator");
    if (t) {
      setKind("text");
      setText(t);
    }
  }, []);

  const content = kind === "text" ? text : ssid ? wifiText({ ssid, password, security, hidden }) : "";
  const source = useDeferredValue(content);
  const code = useMemo(() => {
    if (!source) return { m: null, error: "" };
    try {
      return { m: qrMatrix(source, ecc), error: "" };
    } catch (e) {
      return { m: null, error: (e as Error).message };
    }
  }, [source, ecc]);

  const ratio = contrast(fg, bg);
  const inverted = contrast(fg, "#000000") > contrast(bg, "#000000");
  const warning =
    ratio < 4
      ? "The two colours are too close. Many phones won't read this code. Use a darker code or a lighter background."
      : inverted
        ? "The code is lighter than its background. Some scanner apps can't read light-on-dark codes."
        : "";

  const svg = code.m ? qrSvg(code.m, fg, bg) : "";
  const name = kind === "wifi" ? "wifi-qr-code" : "qr-code";

  const savePng = () => {
    if (!code.m) return;
    qrCanvas(code.m, fg, bg, Number(size)).toBlob((b) => b && downloadBlob(b, `${name}.png`), "image/png");
  };
  const saveSvg = () => svg && downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${name}.svg`);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section aria-label="QR code" className="motion-enter flex min-w-0 flex-[999_1_420px] flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="mx-auto w-full max-w-[22rem]">
          {svg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
              alt={kind === "wifi" ? `QR code to join the Wi-Fi network ${ssid}` : `QR code for ${source}`}
              className="aspect-square w-full rounded-xl border border-border"
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted-foreground">
              {code.error || (kind === "wifi" ? "Type the network name to make a code." : "Type a link or some text to make a code.")}
            </div>
          )}
        </div>
        {warning && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm text-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            {warning}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <Segmented label="PNG size" value={size} options={SIZES.map((s) => ({ value: s, label: `${s} px` }))} onChange={setSize} />
          <div className="flex flex-wrap gap-2">
            <Button size="lg" className="flex-1" onClick={savePng} disabled={!code.m}>
              <Download /> Download PNG
            </Button>
            <Button size="lg" variant="outline" className="flex-1" onClick={saveSvg} disabled={!code.m}>
              <Download /> Download SVG
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            SVG stays sharp at any size, so it&apos;s best for print. Scan the code with your phone once before you print lots of copies.
          </p>
        </div>
      </section>

      <aside aria-label="QR code settings" className="motion-enter flex min-w-0 flex-[1_1_320px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Section title="What it opens">
          <Segmented
            label="What it opens"
            value={kind}
            options={[
              { value: "text", label: "Link or text" },
              { value: "wifi", label: "Wi-Fi" },
            ]}
            onChange={setKind}
          />
          {kind === "text" ? (
            <>
              <Textarea
                aria-label="Link or text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="https://example.com"
                className="min-h-28 font-sans text-[15px]"
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Make a link first:{" "}
                {LINK_TOOLS.map(([href, name], i) => (
                  <span key={href}>
                    {i > 0 && ", "}
                    <Link href={href} className="text-foreground underline underline-offset-4 hover:decoration-cta">
                      {name}
                    </Link>
                  </span>
                ))}
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qr-ssid">Network name</Label>
                <Input id="qr-ssid" value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="Home Wi-Fi" autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">Security</span>
                <Segmented
                  label="Security"
                  value={security}
                  options={[
                    { value: "WPA", label: "WPA" },
                    { value: "WEP", label: "WEP" },
                    { value: "nopass", label: "None" },
                  ]}
                  onChange={setSecurity}
                />
                <span className="text-xs text-muted-foreground">WPA covers WPA2 and WPA3 too. Pick it unless your router says otherwise.</span>
              </div>
              {security !== "nopass" && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="qr-pass">Password</Label>
                  <Input id="qr-pass" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" spellCheck={false} />
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="qr-hidden">Hidden network</Label>
                <Switch id="qr-hidden" checked={hidden} onCheckedChange={setHidden} />
              </div>
            </div>
          )}
        </Section>
        <Section title="Error correction" hint={ECC.find((e) => e.value === ecc)!.hint}>
          <Segmented label="Error correction" value={ecc} options={ECC} onChange={setEcc} />
        </Section>
        <Section title="Colours">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Code</span>
              <ColourField label="Code colour" value={fg} onChange={setFg} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">Background</span>
              <ColourField label="Background colour" value={bg} onChange={setBg} />
            </div>
          </div>
        </Section>
      </aside>
    </div>
  );
}
