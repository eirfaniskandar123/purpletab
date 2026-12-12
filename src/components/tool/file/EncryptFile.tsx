"use client";

import { ArrowLeft, Eye, EyeOff, Lock, LockOpen } from "lucide-react";
import { useState } from "react";
import { Dropzone } from "@/components/tool/Dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/image/process";
import { isLocked, LOCK_MAX, lockedName, LockError, lockFile, unlockFile } from "@/lib/file/lock";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";

function Password({ id, label, value, onChange, show, autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; show: boolean; autoComplete: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function EncryptFile() {
  const [file, setFile] = useState<File | null>(null);
  const [locked, setLocked] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const open = async (files: File[]) => {
    const f = files[0];
    setError("");
    setDone("");
    if (f.size > LOCK_MAX + 64 * 1024) return setError(`${f.name} is larger than 500 MB, which is too big to lock in a browser tab.`);
    setLocked(isLocked(new Uint8Array(await f.slice(0, 64).arrayBuffer())));
    setFile(f);
    setPw("");
    setPw2("");
  };

  useHandoff(open);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      if (locked) {
        const out = await unlockFile(data, pw);
        downloadBlob(new Blob([out.data as Uint8Array<ArrayBuffer>]), out.name);
        setDone(`Unlocked. ${out.name} is in your downloads.`);
      } else {
        const out = await lockFile(data, file.name, pw);
        downloadBlob(new Blob([out as Uint8Array<ArrayBuffer>], { type: "application/octet-stream" }), lockedName(file.name));
        setDone(`Locked. ${lockedName(file.name)} is in your downloads. Keep your password somewhere safe.`);
      }
    } catch (e) {
      setError(e instanceof LockError ? e.message : "Something went wrong. Your device may be low on memory.");
    } finally {
      setBusy(false);
    }
  };

  if (!file)
    return (
      <div className="motion-enter flex flex-col gap-4">
        <Dropzone accept={[]} onFiles={open} multiple={false} title="Drop a file to lock or unlock" noun={["a file", "files"]} hint="Any kind of file, up to 500 MB. Drop a .locked file to unlock it." />
        {error && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );

  const short = !locked && pw.length > 0 && pw.length < 10;
  const differ = !locked && pw2.length > 0 && pw !== pw2;
  const ready = locked ? pw.length > 0 : pw.length > 0 && pw === pw2;

  return (
    <section aria-label={locked ? "Unlock" : "Lock"} className="motion-enter flex max-w-xl flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
            {locked ? <Lock className="size-5" aria-hidden="true" /> : <LockOpen className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{file.name}</p>
            <p className="text-sm text-muted-foreground">
              {formatBytes(file.size)} · {locked ? "Locked file. Type its password to unlock it." : "Pick a password to lock it."}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
          <ArrowLeft /> Different file
        </Button>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) run();
        }}
      >
        <Password id="lock-pw" label="Password" value={pw} onChange={setPw} show={show} autoComplete={locked ? "current-password" : "new-password"} />
        {!locked && <Password id="lock-pw2" label="Type it again" value={pw2} onChange={setPw2} show={show} autoComplete="new-password" />}
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setShow(!show)}>
          {show ? <EyeOff /> : <Eye />} {show ? "Hide password" : "Show password"}
        </Button>
        {differ && <p className="text-sm text-destructive">The two passwords are different.</p>}
        {short && <p className="text-sm text-muted-foreground">Longer is safer. A few unrelated words, like &quot;lamp river orange cloud&quot;, are strong and easy to remember.</p>}
        {!locked && (
          <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted-foreground">
            Nobody can open the locked file without this password, including us. If you forget it, the file can&apos;t be recovered. Only this tool can unlock it.
          </p>
        )}
        <Button type="submit" disabled={!ready || busy} className="self-start">
          {locked ? <LockOpen /> : <Lock />}
          {busy ? (locked ? "Unlocking…" : "Locking…") : locked ? "Unlock and download" : "Lock and download"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="rounded-xl bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {done}
        </p>
      )}
    </section>
  );
}
