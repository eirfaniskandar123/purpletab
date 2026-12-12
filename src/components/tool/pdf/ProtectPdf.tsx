"use client";

import { Download, Eye, EyeOff, LoaderCircle, Lock, LockOpen, RotateCcw } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/image/process";
import { baseName, pdfBlob } from "@/lib/pdf/open";
import { type LockState, lockState, protectPdf, unlockPdf, WrongPassword } from "@/lib/pdf/qpdf";
import { useHandoff } from "@/lib/store/use-handoff";
import { formatBytes } from "@/lib/utils";
import { getTool } from "@/tools/registry";
import { Dropzone } from "../Dropzone";
import { Done, LocalNote, Notes, sortFiles } from "./parts";

function PasswordField({ id, label, value, onChange, show, autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; show: boolean; autoComplete: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function ProtectPdf() {
  const accept = getTool("protect-pdf")!.accept!;
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<LockState | null>(null);
  const [checking, setChecking] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; locked: boolean } | null>(null);
  const [error, setError] = useState("");

  const add = useCallback((files: File[]) => {
    const { ok, bad } = sortFiles(files);
    if (ok.length > 1) bad.push(`One PDF at a time, so ${ok.length - 1} ${ok.length === 2 ? "was" : "were"} skipped`);
    setSkipped(bad);
    setError("");
    const f = ok[0];
    if (!f) return;
    setChecking(true);
    f.arrayBuffer()
      .then((buf) => lockState(new Uint8Array(buf)))
      .then((s) => {
        setFile(f);
        setState(s);
        setPassword("");
        setAgain("");
      })
      .catch((e) => setSkipped((s) => [...s, `${f.name}: ${e instanceof Error ? e.message : "couldn't read this file"}`]))
      .finally(() => setChecking(false));
  }, []);
  useHandoff(add);

  const reset = () => {
    setFile(null);
    setState(null);
    setResult(null);
    setSkipped([]);
    setError("");
    setPassword("");
    setAgain("");
  };

  async function run() {
    if (!file || !state) return;
    setError("");
    setBusy(true);
    try {
      const input = new Uint8Array(await file.arrayBuffer());
      if (state === "open") {
        const out = await protectPdf(input, password);
        setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-protected.pdf`, locked: true });
      } else {
        const out = await unlockPdf(input, state === "restricted" ? "" : password);
        setResult({ blob: pdfBlob(out), name: `${baseName(file.name)}-unlocked.pdf`, locked: false });
      }
    } catch (e) {
      setError(e instanceof WrongPassword ? e.message : e instanceof Error ? `Couldn't finish: ${e.message}` : "Couldn't finish.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done
        title={result.locked ? "Done. Your PDF is locked." : "Done. Your PDF is unlocked."}
        icon={result.locked ? <Lock aria-hidden="true" className="size-8" /> : <LockOpen aria-hidden="true" className="size-8" />}
        line={`${result.name} · ${formatBytes(result.blob.size)}${result.locked ? " · keep the password safe" : ""}`}
      >
        <Button size="lg" onClick={() => downloadBlob(result.blob, result.name)}>
          <Download /> Download PDF
        </Button>
        <Button size="lg" variant="ghost" onClick={reset}>
          <RotateCcw /> Start over
        </Button>
      </Done>
    );
  }

  const tooShort = state === "open" && password.length > 0 && password.length < 6;
  const mismatch = state === "open" && again.length > 0 && again !== password;
  const ready = state === "restricted" || (state === "needs-password" && password.length > 0) || (state === "open" && password.length >= 6 && again === password);

  return (
    <div className="flex flex-col gap-4">
      <Notes skipped={skipped} error={error} />
      {!file || !state ? (
        checking ? (
          <div role="status" className="grid min-h-72 place-items-center rounded-2xl border border-border bg-card text-muted-foreground">
            <span className="flex items-center gap-2">
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> Checking the PDF…
            </span>
          </div>
        ) : (
          <Dropzone accept={accept} onFiles={add} multiple={false} title="Drop a PDF to lock or unlock" noun={["a PDF", "PDFs"]} />
        )
      ) : (
        <form
          aria-label={state === "open" ? "Add a password" : "Unlock"}
          onSubmit={(e) => {
            e.preventDefault();
            if (ready && !busy) void run();
          }}
          className="motion-enter mx-auto flex w-full max-w-lg flex-col gap-5 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted">{state === "open" ? <Lock className="size-5" aria-hidden="true" /> : <LockOpen className="size-5" aria-hidden="true" />}</span>
            <div className="min-w-0">
              <p className="truncate font-semibold" title={file.name}>
                {file.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {state === "open" && "This PDF has no password. Add one, and the PDF will ask for it every time it opens."}
                {state === "needs-password" && "This PDF is locked. Type its password to save a copy without it."}
                {state === "restricted" && "This PDF opens without a password, but it's locked against changes such as printing or copying. You can remove that lock."}
              </p>
            </div>
          </div>

          {state !== "restricted" && (
            <div className="flex flex-col gap-3">
              <PasswordField id="pdf-password" label={state === "open" ? "New password" : "Password"} value={password} onChange={setPassword} show={show} autoComplete={state === "open" ? "new-password" : "current-password"} />
              {state === "open" && <PasswordField id="pdf-password-again" label="Type it again" value={again} onChange={setAgain} show={show} autoComplete="new-password" />}
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted-foreground" aria-live="polite">
                  {tooShort ? "Use at least 6 characters." : mismatch ? "The passwords don't match yet." : state === "open" ? "Longer is safer. There is no way to get the file back without it." : ""}
                </span>
                <Button variant="ghost" size="sm" type="button" onClick={() => setShow((v) => !v)} aria-pressed={show}>
                  {show ? <EyeOff /> : <Eye />} {show ? "Hide" : "Show"}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <Button size="lg" type="submit" disabled={busy || !ready}>
              {busy ? <LoaderCircle className="animate-spin" /> : state === "open" ? <Lock /> : <LockOpen />}
              {state === "open" ? "Protect PDF" : state === "restricted" ? "Remove the lock" : "Unlock PDF"}
            </Button>
            <div className="flex items-center justify-between gap-3">
              <LocalNote />
              <Button variant="ghost" size="sm" type="button" disabled={busy} onClick={reset}>
                Other PDF
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
