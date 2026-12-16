/**
 * JWT decoder: read a token's header and payload, name the standard claims, and check the signature
 * with a secret (HS*) or a public key (RS*, PS*, ES*) as PEM or JWK. Nothing leaves the browser.
 */

export function b64uToBytes(s: string): Uint8Array {
  let t = s.replace(/-/g, "+").replace(/_/g, "/");
  t += "===".slice((t.length + 3) % 4);
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64u(b: ArrayBuffer | Uint8Array): string {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let bin = "";
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const b64uEncode = (s: string) => bytesToB64u(new TextEncoder().encode(s));
export const b64uDecode = (s: string) => new TextDecoder().decode(b64uToBytes(s));

export type Decoded =
  | { ok: true; parts: [string, string, string]; header: Record<string, unknown>; payload: Record<string, unknown> }
  | { ok: false; error: string; parts?: string[] };

/** Clean up a pasted token: "Bearer ", quotes and spaces go. */
export const cleanToken = (t: string) => t.trim().replace(/^Bearer\s+/i, "").replace(/^["']|["']$/g, "").replace(/\s+/g, "");

export function decodeJwt(input: string): Decoded {
  const t = cleanToken(input);
  if (!t) return { ok: false, error: "" };
  const parts = t.split(".");
  if (parts.length === 5) return { ok: false, parts, error: "This is an encrypted token (JWE, 5 parts). Only the server with the key can read it." };
  if (parts.length !== 3) return { ok: false, parts, error: `Not a JWT: it needs 3 parts split by dots, and this has ${parts.length}.` };
  let header: unknown, payload: unknown;
  try {
    header = JSON.parse(b64uDecode(parts[0]));
  } catch {
    return { ok: false, parts, error: "The header (the first part) isn't valid Base64url JSON." };
  }
  try {
    payload = JSON.parse(b64uDecode(parts[1]));
  } catch {
    return { ok: false, parts, error: "The payload (the middle part) isn't valid Base64url JSON." };
  }
  if (!header || typeof header !== "object" || Array.isArray(header)) return { ok: false, parts, error: "The header isn't a JSON object." };
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { ok: false, parts, error: "The payload isn't a JSON object." };
  return { ok: true, parts: parts as [string, string, string], header: header as Record<string, unknown>, payload: payload as Record<string, unknown> };
}

export const CLAIM_NAMES: Record<string, string> = {
  iss: "Issued by",
  sub: "Subject (who it's about)",
  aud: "Meant for",
  exp: "Expires",
  nbf: "Not valid before",
  iat: "Issued at",
  auth_time: "Signed in at",
  jti: "Token id",
  azp: "Requested by",
  nonce: "Nonce",
  sid: "Session id",
  scope: "Scope",
  scp: "Scope",
  name: "Name",
  given_name: "First name",
  family_name: "Last name",
  email: "Email",
  email_verified: "Email checked",
  role: "Role",
  roles: "Roles",
  alg: "Algorithm",
  typ: "Type",
  kid: "Key id",
  cty: "Content type",
};

export const TIME_CLAIMS = new Set(["exp", "nbf", "iat", "auth_time", "updated_at"]);

/** "in 3 hours", "2 days ago". */
export function relative(seconds: number, now = Date.now() / 1000): string {
  const d = seconds - now;
  const a = Math.abs(d);
  if (a < 5) return "now";
  const [n, unit] =
    a < 90
      ? [Math.round(a), "second"]
      : a < 2700
        ? [Math.round(a / 60), "minute"]
        : a < 129600
          ? [Math.round(a / 3600), "hour"]
          : a < 86400 * 60
            ? [Math.round(a / 86400), "day"]
            : a < 86400 * 730
              ? [Math.round(a / 86400 / 30.44), "month"]
              : [Math.round(a / 86400 / 365.25), "year"];
  const w = `${n} ${unit}${n === 1 ? "" : "s"}`;
  return d >= 0 ? `in ${w}` : `${w} ago`;
}

export type Status = { tone: "ok" | "bad" | "mid"; text: string };

export function status(payload: Record<string, unknown>, now = Date.now() / 1000): Status {
  const exp = typeof payload.exp === "number" ? payload.exp : null;
  const nbf = typeof payload.nbf === "number" ? payload.nbf : null;
  if (exp !== null && exp < now) return { tone: "bad", text: `Expired ${relative(exp, now)}` };
  if (nbf !== null && nbf > now) return { tone: "mid", text: `Not valid yet, starts ${relative(nbf, now)}` };
  if (exp !== null) return { tone: "ok", text: `Valid, expires ${relative(exp, now)}` };
  return { tone: "mid", text: "No expiry date" };
}

// ---- Signature --------------------------------------------------------------

const HASH: Record<string, string> = { "256": "SHA-256", "384": "SHA-384", "512": "SHA-512" };

type Verify = { ok: true; valid: boolean } | { ok: false; error: string };

export function keyKind(alg: string): "secret" | "public" | "none" | "unknown" {
  if (/^HS(256|384|512)$/.test(alg)) return "secret";
  if (/^(RS|PS|ES)(256|384|512)$/.test(alg)) return "public";
  if (alg === "none") return "none";
  return "unknown";
}

function pemToDer(pem: string): Uint8Array | null {
  const m = pem.match(/-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/);
  if (!m) return null;
  if (!/PUBLIC KEY/.test(m[1])) throw new Error(m[1].includes("PRIVATE") ? "That's a private key. Paste the public key instead; keep the private one secret." : `A "${m[1]}" isn't a public key.`);
  if (m[1] === "RSA PUBLIC KEY") throw new Error('This is an old-style "RSA PUBLIC KEY". Paste a key that starts with "BEGIN PUBLIC KEY".');
  return b64uToBytes(m[2].replace(/\s+/g, "").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
}

function importParams(alg: string): { imp: RsaHashedImportParams | EcKeyImportParams; ver: AlgorithmIdentifier | RsaPssParams | EcdsaParams } {
  const bits = alg.slice(2);
  const hash = HASH[bits];
  if (alg.startsWith("RS")) return { imp: { name: "RSASSA-PKCS1-v1_5", hash }, ver: { name: "RSASSA-PKCS1-v1_5" } };
  if (alg.startsWith("PS")) return { imp: { name: "RSA-PSS", hash }, ver: { name: "RSA-PSS", saltLength: Number(bits) / 8 } as RsaPssParams };
  const curve = { "256": "P-256", "384": "P-384", "512": "P-521" }[bits]!;
  return { imp: { name: "ECDSA", namedCurve: curve }, ver: { name: "ECDSA", hash } as EcdsaParams };
}

/** Check the signature. `key` is the secret for HS*, or a PEM public key or JWK (or a JWKS, matched by kid) for the rest. */
export async function verifyJwt(parts: [string, string, string], alg: string, key: string, kid?: string, secretIsBase64 = false): Promise<Verify> {
  const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  let sig: Uint8Array;
  try {
    sig = b64uToBytes(parts[2]);
  } catch {
    return { ok: false, error: "The signature part isn't valid Base64url." };
  }
  const kind = keyKind(alg);
  try {
    if (kind === "secret") {
      const raw = secretIsBase64 ? b64uToBytes(key.trim().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")) : new TextEncoder().encode(key);
      const k = await crypto.subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: HASH[alg.slice(2)] }, false, ["sign"]);
      const mine = new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
      return { ok: true, valid: mine.length === sig.length && mine.every((b, i) => b === sig[i]) };
    }
    if (kind === "public") {
      const { imp, ver } = importParams(alg);
      const text = key.trim();
      let k: CryptoKey;
      if (text.startsWith("{")) {
        let jwk = JSON.parse(text) as JsonWebKey & { keys?: (JsonWebKey & { kid?: string })[] };
        if (Array.isArray(jwk.keys)) {
          const found = jwk.keys.find((x) => (kid ? x.kid === kid : true));
          if (!found) return { ok: false, error: kid ? `No key with kid "${kid}" in that key set.` : "That key set is empty." };
          jwk = found;
        }
        // Drop the fields that would stop the browser importing it for checking only.
        const pub: JsonWebKey & { use?: string } = { ...jwk };
        delete pub.alg;
        delete pub.use;
        delete pub.key_ops;
        if ("d" in pub) return { ok: false, error: "That's a private key. Paste the public key instead; keep the private one secret." };
        k = await crypto.subtle.importKey("jwk", pub, imp, false, ["verify"]);
      } else {
        const der = pemToDer(text);
        if (!der) return { ok: false, error: 'Paste the public key as PEM ("-----BEGIN PUBLIC KEY-----") or as JWK JSON.' };
        k = await crypto.subtle.importKey("spki", der as BufferSource, imp, false, ["verify"]);
      }
      return { ok: true, valid: await crypto.subtle.verify(ver, k, sig as BufferSource, data) };
    }
    if (kind === "none") return { ok: false, error: 'This token says "alg: none", so it has no signature. Never accept these.' };
    return { ok: false, error: `${alg} isn't an algorithm this tool can check.` };
  } catch (e) {
    const msg = (e as Error).message;
    if (e instanceof SyntaxError) return { ok: false, error: "That key isn't valid JSON." };
    if (/private key|old-style|isn't a public key/.test(msg)) return { ok: false, error: msg };
    return { ok: false, error: `That key doesn't work with ${alg}. Check it's the right type of key.` };
  }
}

/** Sign HS* tokens. Used for the sample token and in tests. */
export async function signHs(header: object, payload: object, secret: string): Promise<string> {
  const alg = (header as { alg?: string }).alg ?? "HS256";
  const hp = `${b64uEncode(JSON.stringify(header))}.${b64uEncode(JSON.stringify(payload))}`;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: HASH[alg.slice(2)] }, false, ["sign"]);
  return `${hp}.${bytesToB64u(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(hp)))}`;
}
