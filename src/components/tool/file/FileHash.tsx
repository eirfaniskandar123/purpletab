"use client";

import { ArrowLeft, Check, X } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALGOS, type Algo, hashAll, readHash } from "@/lib/file/hash";
import { HASH_MAX } from "@/lib/file/limits";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn, formatBytes } from "@/lib/utils";

export function FileHash() {
  const [file, setFile] = useState<File | null>(null);
  const [hashes, setHashes] = useState<Record<Algo, string> | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [expected, setExpected] = useState("");

  const open = async (files: File[]) => {
    const f = files[0];
    setError("");
    if (f.size > HASH_MAX) return setError(`${f.name} is larger than 1 GB, which is too big to check in a browser tab.`);
    setFile(f);
    setHashes(null);
    setProgress(0);
    try {
      setHashes(await hashAll(new Uint8Array(await f.arrayBuffer()), setProgress));
    } catch {
      setFile(null);
      setError(`${f.name} couldn't be read. Your device may be low on memory.`);
    }
  };

  useHandoff(open);

  const want = readHash(expected);
  const match = hashes && want ? want.algos.find((a) => hashes[a] === want.hex) : undefined;

  const compare = (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="hash-expected" className="text-sm font-semibold">
        Checksum to compare <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <Input id="hash-expected" value={expected} spellCheck={false} onChange={(e) => setExpected(e.target.value)} placeholder="Paste the checksum from the download page" className="font-mono text-[13px]" />
      {expected.trim() && !want && <p className="text-xs text-muted-foreground">That doesn&apos;t look like an MD5 or SHA checksum yet.</p>}
    </div>
  );

  if (!file)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={open} multiple={false} title="Drop any file" noun={["a file", "files"]} hint="Any kind of file, up to 1 GB. It stays on your device." />
        {error && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <section aria-label="Compare" className="rounded-2xl border border-border bg-card p-5">
          {compare}
        </section>
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Your file" className="motion-enter flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{file.name}</p>
            <p className="text-sm text-muted-foreground">{formatBytes(file.size)}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
            <ArrowLeft /> Different file
          </Button>
        </div>
        {compare}
        {hashes && want && (
          <p role="status" className={cn("flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold", match ? "bg-success/15 text-success" : "bg-destructive/12 text-destructive")}>
            {match ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
            {match ? `It matches. The ${match} checksum is the same, so the file is complete and unchanged.` : `No match. The file may be incomplete or changed. Download it again, or check you copied the right ${want.algos[0]} checksum.`}
          </p>
        )}
      </section>

      <section aria-label="Checksums" className="motion-enter flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
        <p className="font-semibold">Checksums</p>
        {!hashes ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Working out the checksums… {Math.round(progress * 100)}%
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {ALGOS.map((a) => (
              <li key={a} className={cn("flex flex-col gap-1 rounded-xl bg-surface px-4 py-3", match === a && "ring-2 ring-success")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{a}</span>
                  <CopyButton text={hashes[a]} label={`Copy the ${a} checksum`} />
                </div>
                <code aria-label={`${a} checksum`} className="break-all font-mono text-[13px] text-muted-foreground">
                  {hashes[a]}
                </code>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
