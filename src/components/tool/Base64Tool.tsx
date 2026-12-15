"use client";

import { Check, Copy, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { clearHandoff, readHandoff } from "@/lib/store/handoff";
import { stagger } from "@/lib/motion";
import { formatBytes } from "@/lib/utils";
import { Dropzone } from "./Dropzone";
import { checkImage, refusedText } from "./file-check";
import { BASE64_IMAGES } from "@/tools/registry";

const MAX = 10 * 1024 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function CopyBlock({ label, value, index }: { label: string; value: string; index: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={stagger(index)} className="motion-enter flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{label}</h2>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check className="text-success" /> : <Copy />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface p-3 font-mono text-xs leading-relaxed text-muted-foreground">
        {value.length > 2400 ? `${value.slice(0, 2400)}… (${value.length.toLocaleString()} characters, copy gets all of it)` : value}
      </pre>
    </div>
  );
}

export function Base64Tool() {
  const [file, setFile] = useState<File | null>(null);
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");
  const took = useRef(false);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    setError("");
    if (f.size > MAX) return setError(`${f.name} is ${formatBytes(f.size)}. Base64 is meant for small images (up to 10 MB).`);
    // Checked by what the file really is, so the data: address names the right type.
    const v = await checkImage(f, BASE64_IMAGES);
    if (!v.ok) return setError(refusedText(v, BASE64_IMAGES));
    setFile(v.file);
    setDataUrl(await readAsDataUrl(v.file));
  }, []);

  useEffect(() => {
    if (took.current) return;
    took.current = true;
    const h = readHandoff();
    if (h.length) {
      clearHandoff();
      onFiles(h);
    }
  }, [onFiles]);

  if (!file || !dataUrl) {
    return (
      <div className="flex flex-col gap-3">
        {error && <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">{error}</p>}
        <Dropzone accept={BASE64_IMAGES} onFiles={onFiles} multiple={false} title="Drop an image here" />
      </div>
    );
  }

  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bigger = Math.round((dataUrl.length / file.size - 1) * 100);
  return (
    <div className="flex flex-col gap-5">
      <div className="motion-enter flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dataUrl} alt="" className="size-16 rounded-lg bg-surface object-contain" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{file.name}</span>
          <span className="text-sm text-muted-foreground">
            {formatBytes(file.size)} → {formatBytes(dataUrl.length)} as Base64 ({bigger}% larger)
          </span>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setFile(null);
            setDataUrl("");
          }}
        >
          <RotateCcw /> Another image
        </Button>
      </div>
      {file.size > 20 * 1024 && (
        <p className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
          Tip: Base64 works best for small images such as icons (under about 20 KB). For bigger images a normal file loads faster.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <CopyBlock index={0} label="Data URI" value={dataUrl} />
        <CopyBlock index={1} label="CSS background" value={`background-image: url("${dataUrl}");`} />
        <CopyBlock index={2} label="HTML image" value={`<img src="${dataUrl}" alt="">`} />
        <CopyBlock index={3} label="Base64 only" value={base64} />
        <CopyBlock index={4} label="JSON" value={JSON.stringify({ name: file.name, type: file.type, data: base64 })} />
        <CopyBlock index={5} label="Markdown" value={`![${file.name}](${dataUrl})`} />
      </div>
    </div>
  );
}
