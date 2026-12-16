"use client";

import { CircleCheck, CircleX, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { md5, toHex } from "@/lib/file/hash";
import { useHandoffText } from "@/lib/store/use-handoff";
import { formatList, formatUuid, uuidV4, uuidV7 } from "@/lib/text/uuid";
import { cn } from "@/lib/utils";
import { Card, CopyMain, Field, Note, Toggle } from "../creator/parts";
import { Counter } from "./Counter";

type Mode = "uuid" | "hash";
type Version = "4" | "7";
const SHAS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;
type HashName = "MD5" | (typeof SHAS)[number];

const fromHex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

function Uuids() {
  const [version, setVersion] = useState<Version>("4");
  const [count, setCount] = useState(5);
  const [upper, setUpper] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [quoted, setQuoted] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const make = useCallback(() => setIds(Array.from({ length: count }, version === "7" ? () => uuidV7() : uuidV4)), [count, version]);
  useEffect(make, [make]);
  const f = { upper, hyphens, quoted };
  const all = formatList(ids, f);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card label="UUIDs">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
          <Field label="Version" hint={version === "7" ? "Starts with the time, so they sort in order." : "Fully random."}>
            <Segmented
              label="Version"
              className="sm:w-80"
              value={version}
              onChange={setVersion}
              options={[
                { value: "4", label: "v4 random" },
                { value: "7", label: "v7 sorts by time" },
              ]}
            />
          </Field>
          <Field id="uuid-n" label="How many" note="up to 1,000">
            <Counter id="uuid-n" label="How many" value={count} onChange={setCount} min={1} max={1000} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Toggle id="uuid-up" label="Capital letters" checked={upper} onChange={setUpper} />
          <Toggle id="uuid-dash" label="Hyphens" checked={hyphens} onChange={setHyphens} />
          <Toggle id="uuid-q" label="In quotes, with commas" checked={quoted} onChange={setQuoted} />
        </div>
        <ol aria-label="Your UUIDs" className="flex max-h-[26rem] flex-col overflow-auto rounded-xl border border-border">
          {ids.slice(0, 100).map((id) => {
            const s = formatUuid(id, f);
            return (
              <li key={id} className="flex items-center justify-between gap-3 border-b border-border px-3.5 py-1.5 last:border-b-0">
                <code className="font-mono text-[13.5px] wrap-anywhere">{s}</code>
                <CopyButton text={s} label="Copy" />
              </li>
            );
          })}
        </ol>
        {ids.length > 100 && <p className="-mt-2 text-xs text-muted-foreground">And {(ids.length - 100).toLocaleString()} more. Copy all takes every one.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <CopyMain text={all} label={ids.length === 1 ? "Copy" : "Copy all"} done={`Copied ${ids.length.toLocaleString()}`} />
          <Button variant="outline" size="lg" onClick={make}>
            <RefreshCw aria-hidden="true" />
            Make new ones
          </Button>
        </div>
      </Card>
      <Card label="Which version?">
        <h2 className="font-semibold">Which version?</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          <b className="text-foreground">v4</b> is fully random: the usual choice for ids.
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          <b className="text-foreground">v7</b> starts with the time, so new ids sort after old ones. Databases store them faster in order.
        </p>
        <Note>Made with your browser&rsquo;s secure random numbers. Nothing is sent anywhere.</Note>
      </Card>
    </div>
  );
}

function Hashes({ text, setText }: { text: string; setText: (t: string) => void }) {
  const [fmt, setFmt] = useState<"hex" | "b64">("hex");
  const [upper, setUpper] = useState(false);
  const [given, setGiven] = useState("");
  const [hashes, setHashes] = useState<Partial<Record<HashName, string>>>({});
  const input = useDeferredValue(text);
  const bytes = useMemo(() => new TextEncoder().encode(input), [input]);

  useEffect(() => {
    let live = true;
    void Promise.all(SHAS.map(async (a) => [a, toHex(new Uint8Array(await crypto.subtle.digest(a, bytes)))] as const)).then((shas) => {
      if (live) setHashes({ MD5: md5(bytes), ...Object.fromEntries(shas) });
    });
    return () => {
      live = false;
    };
  }, [bytes]);

  const show = (hex: string) => (fmt === "b64" ? toB64(fromHex(hex)) : upper ? hex.toUpperCase() : hex);
  const want = given.trim().replace(/\s+/g, "");
  const rows = (["MD5", ...SHAS] as HashName[]).filter((n) => hashes[n]).map((n) => ({ name: n, hex: hashes[n]!, shown: show(hashes[n]!) }));
  const match = want ? rows.find((r) => r.hex === want.toLowerCase() || toB64(fromHex(r.hex)) === want) : undefined;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card label="Hash text">
        <Field id="hash-in" label="Text" hint={`${bytes.length.toLocaleString()} bytes as UTF-8.`} aside={text ? <Button variant="ghost" size="sm" onClick={() => setText("")}>Clear</Button> : undefined}>
          <Textarea id="hash-in" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text." className="min-h-28 text-[13px]" />
        </Field>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Segmented
            label="Show as"
            className="w-56"
            value={fmt}
            onChange={setFmt}
            options={[
              { value: "hex", label: "Hex" },
              { value: "b64", label: "Base64" },
            ]}
          />
          {fmt === "hex" && <Toggle id="hash-up" label="Capital letters" checked={upper} onChange={setUpper} />}
        </div>
        <dl aria-label="Hashes" className="flex flex-col rounded-xl border border-border">
          {rows.map((r) => (
            <div key={r.name} className={cn("flex items-center gap-3 border-b border-border px-3.5 py-2 last:border-b-0", match?.name === r.name && "bg-success/10")}>
              <dt className="w-20 shrink-0 text-[13px] font-semibold">{r.name}</dt>
              <dd className="min-w-0 flex-1 font-mono text-[13px] wrap-anywhere">{r.shown}</dd>
              <CopyButton text={r.shown} label="Copy" />
            </div>
          ))}
        </dl>
        <Field
          id="hash-check"
          label="Check against a hash"
          note="paste the one you were given"
          hint={
            want ? (
              <span aria-live="polite" className={cn("flex items-start gap-1.5", match ? "text-success" : "text-destructive")}>
                {match ? <CircleCheck className="mt-px size-3.5 shrink-0" aria-hidden="true" /> : <CircleX className="mt-px size-3.5 shrink-0" aria-hidden="true" />}
                {match ? `It matches the ${match.name} hash of this text.` : "No match. Check for a space or a new line at the end of the text."}
              </span>
            ) : undefined
          }
        >
          <Input id="hash-check" value={given} onChange={(e) => setGiven(e.target.value)} spellCheck={false} autoComplete="off" className="font-mono text-[13px]" />
        </Field>
        <div>
          <CopyMain text={hashes["SHA-256"] ? show(hashes["SHA-256"]) : ""} label="Copy SHA-256" done="Copied the SHA-256" />
        </div>
      </Card>
      <Card label="Hashing a file?">
        <h2 className="font-semibold">Hashing a file?</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Use{" "}
          <Link href="/file-hash" className="font-medium text-foreground underline underline-offset-2">
            File hash
          </Link>{" "}
          to check a download against the checksum on its page.
        </p>
        <Note>Text is hashed as UTF-8, the same as most tools and command lines. MD5 and SHA-1 are fine for checksums but not for passwords or security.</Note>
      </Card>
    </div>
  );
}

export function UuidHash() {
  const [mode, setMode] = useState<Mode>("uuid");
  const [text, setText] = useState("hello world");
  // A file handed over from another page means "hash this".
  useHandoffText(
    useCallback((t: string) => {
      setText(t);
      setMode("hash");
    }, []),
  );
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Make"
        className="motion-enter w-full sm:w-80"
        value={mode}
        onChange={setMode}
        options={[
          { value: "uuid", label: "UUIDs" },
          { value: "hash", label: "Hash text" },
        ]}
      />
      {mode === "uuid" ? <Uuids /> : <Hashes text={text} setText={setText} />}
    </div>
  );
}
