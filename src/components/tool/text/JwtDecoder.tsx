"use client";

import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useHandoffText } from "@/lib/store/use-handoff";
import { CLAIM_NAMES, decodeJwt, keyKind, relative, signHs, status, TIME_CLAIMS, verifyJwt } from "@/lib/text/jwt";
import { cn } from "@/lib/utils";
import { Card, CopyMain, Field, Note, Toggle } from "../creator/parts";

const DEMO_SECRET = "localtab-demo";

async function sampleToken() {
  const now = Math.floor(Date.now() / 1000);
  return signHs(
    { alg: "HS256", typ: "JWT" },
    { sub: "user_8421", name: "Ana Example", role: "editor", iss: "https://auth.example.com", aud: "example-app", iat: now - 3600, nbf: now - 3600, exp: now + 3 * 3600 },
    DEMO_SECRET,
  );
}

const when = (s: number) => new Date(s * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

type Check = { tone: "ok" | "bad" | "hint"; text: string };

export function JwtDecoder() {
  const [token, setToken] = useState("");
  const [sample, setSample] = useState(false);
  useHandoffText(setToken);
  const [key, setKey] = useState("");
  const [b64Secret, setB64Secret] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);

  useEffect(() => {
    let live = true;
    void sampleToken().then((t) => {
      if (!live) return;
      setToken((cur) => cur || t);
      setSample(true);
    });
    const id = setInterval(() => setNow(Date.now() / 1000), 30_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  const d = useMemo(() => decodeJwt(token), [token]);
  const alg = d.ok ? String(d.header.alg ?? "") : "";
  const kind = keyKind(alg);
  const kid = d.ok && typeof d.header.kid === "string" ? d.header.kid : undefined;

  useEffect(() => {
    if (!d.ok) return setCheck(null);
    if (kind === "none") return setCheck({ tone: "bad", text: 'This token says "alg: none", so it has no signature. Never accept these.' });
    if (kind === "unknown") return setCheck({ tone: "hint", text: `${alg || "No algorithm"} isn't one this tool can check.` });
    if (!key.trim())
      return setCheck({
        tone: "hint",
        text: kind === "secret" ? `Paste the secret to check the token wasn't changed.${sample && token ? ` For the sample, it's ${DEMO_SECRET}.` : ""}` : `Paste the public key (PEM or JWK) to check the token wasn't changed.`,
      });
    let live = true;
    void verifyJwt(d.parts, alg, key, kid, b64Secret).then((r) => {
      if (!live) return;
      if (!r.ok) setCheck({ tone: "bad", text: r.error });
      else
        setCheck(
          r.valid
            ? { tone: "ok", text: `Signature checks out: the token was signed with this ${kind === "secret" ? "secret" : "key"} and hasn't been changed.` }
            : { tone: "bad", text: `Signature doesn't match: wrong ${kind === "secret" ? "secret" : "key"}, or the token was changed.` },
        );
    });
    return () => {
      live = false;
    };
  }, [d, alg, kind, kid, key, b64Secret, sample, token]);

  const st = d.ok ? status(d.payload, now) : null;
  const header = d.ok ? JSON.stringify(d.header, null, 2) : "";
  const payload = d.ok ? JSON.stringify(d.payload, null, 2) : "";

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card label="Token">
        <Field
          id="jwt-in"
          label="Token"
          aside={
            <span className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void sampleToken().then(setToken);
                  setSample(true);
                  setKey("");
                }}
              >
                Try a sample
              </Button>
              <Button variant="ghost" size="sm" disabled={!token} onClick={() => setToken("")}>
                Clear
              </Button>
            </span>
          }
          hint={sample && d.ok && d.payload.sub === "user_8421" ? "A sample token, made up for this page." : "Paste a token, with or without “Bearer”."}
        >
          <Textarea
            id="jwt-in"
            spellCheck={false}
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              setSample(false);
            }}
            placeholder="eyJhbGciOi…"
            className="min-h-28 text-[13px] wrap-anywhere"
          />
        </Field>

        {!d.ok && d.error && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-[13.5px]">
            <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            {d.error}
          </p>
        )}

        {d.ok && (
          <>
            <p aria-label="The token's three parts" className="rounded-xl border border-border bg-surface px-3.5 py-3 font-mono text-[13px] leading-relaxed wrap-anywhere">
              <span className="text-[#c2410c] dark:text-[#fb923c]">{d.parts[0]}</span>.<span className="text-[#7c3aed] dark:text-[#c4b5fd]">{d.parts[1]}</span>.
              <span className="text-[#0369a1] dark:text-[#7dd3fc]">{d.parts[2]}</span>
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Header" aside={<CopyButton text={header} label="Copy the header" />}>
                <pre className="overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3.5 font-mono text-[13px] leading-relaxed text-[#c2410c] wrap-anywhere dark:text-[#fb923c]">{header}</pre>
              </Field>
              <Field label="Payload">
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3.5 font-mono text-[13px] leading-relaxed text-[#7c3aed] wrap-anywhere dark:text-[#c4b5fd]">{payload}</pre>
              </Field>
            </div>

            <Field
              id="jwt-key"
              label="Check the signature"
              note={kind === "secret" ? `${alg} secret` : kind === "public" ? `${alg} public key, PEM or JWK` : undefined}
              hint={
                check && (
                  <span aria-live="polite" className={cn("flex items-start gap-1.5", check.tone === "ok" && "text-success", check.tone === "bad" && "text-destructive")}>
                    {check.tone === "ok" ? <CircleCheck className="mt-px size-3.5 shrink-0" aria-hidden="true" /> : check.tone === "bad" ? <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" /> : null}
                    {check.text}
                  </span>
                )
              }
            >
              <Textarea
                id="jwt-key"
                spellCheck={false}
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={kind === "public" ? "-----BEGIN PUBLIC KEY-----" : "Paste the secret"}
                className={cn("text-[13px]", kind === "public" ? "min-h-28" : "min-h-11")}
              />
            </Field>
            {kind === "secret" && <Toggle id="jwt-b64" label="The secret is Base64" hint="Some services, like Auth0 and older Firebase setups, give the secret as Base64." checked={b64Secret} onChange={setB64Secret} />}

            <div className="flex flex-wrap items-center gap-2">
              <CopyMain text={payload} label="Copy payload" done="Copied the payload" />
            </div>
          </>
        )}
      </Card>

      <aside className="flex min-w-0 flex-col gap-4">
        <Card label="Claims">
          {st && (
            <p
              className={cn(
                "flex items-center gap-2 rounded-xl px-3 py-2.5 text-[14px] font-medium",
                st.tone === "ok" ? "bg-success/10 text-success" : st.tone === "bad" ? "bg-destructive/10 text-destructive" : "bg-surface text-foreground",
              )}
            >
              {st.tone === "ok" ? <CircleCheck className="size-4 shrink-0" aria-hidden="true" /> : <CircleAlert className="size-4 shrink-0" aria-hidden="true" />}
              {st.text}
            </p>
          )}
          {d.ok && <p className="-mt-2 text-xs text-muted-foreground">Signed with {alg || "no algorithm"}.</p>}
          <h2 className="font-semibold">Claims</h2>
          {d.ok ? (
            <dl className="flex flex-col divide-y divide-border text-[13.5px]">
              {Object.entries(d.payload).map(([k, v]) => {
                const isTime = TIME_CLAIMS.has(k) && typeof v === "number";
                return (
                  <div key={k} className="flex flex-col gap-0.5 py-2 first:pt-0">
                    <dt className="flex items-baseline justify-between gap-2">
                      <span className="font-medium">{CLAIM_NAMES[k] ?? k}</span>
                      <code className="font-mono text-xs text-muted-foreground">{k}</code>
                    </dt>
                    <dd className="min-w-0 wrap-anywhere">
                      {isTime ? (
                        <>
                          {when(v)}
                          <span className="block text-xs text-muted-foreground">
                            {relative(v, now)} · <code className="font-mono">{v}</code>
                          </span>
                        </>
                      ) : (
                        <code className="font-mono text-[13px]">{typeof v === "string" ? v : JSON.stringify(v)}</code>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Paste a token to see what it says.</p>
          )}
          <Note>Decoding doesn&rsquo;t prove a token is genuine: anyone can write one. Only a signature check with the right key does. Nothing you paste leaves your browser.</Note>
        </Card>
      </aside>
    </div>
  );
}
