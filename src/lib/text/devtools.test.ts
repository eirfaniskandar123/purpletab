import { describe, expect, it } from "vitest";
import { countRows, diffLines, diffTokens, diffWords, unifiedDiff, type Op } from "./diff";
import { asLiteral, compile, explain, findMatches } from "./regex";
import { decodeJwt, relative, signHs, status, verifyJwt, b64uEncode, bytesToB64u } from "./jwt";
import { formatList, uuidV4, uuidV7, v7Time } from "./uuid";
import { allZones, formats, fromParts, isoWeek, modernZone, offsetMinutes, parseTimestamp, partsIn } from "./time";
import { lorem, loremOut } from "./lorem";

const apply = (ops: Op[]) => ({
  a: ops.filter((o) => o.t !== "+").map((o) => o.a),
  b: ops.filter((o) => o.t !== "-").map((o) => o.b),
});

describe("diff", () => {
  it("rebuilds both sides with the fewest edits", () => {
    const a = "ABCABBA".split(""),
      b = "CBABAC".split("");
    const ops = diffTokens(a, b, (x) => x);
    expect(apply(ops)).toEqual({ a, b });
    expect(ops.filter((o) => o.t !== "=").length).toBe(5);
  });

  it("falls back to one block when the texts are too different", () => {
    const ops = diffTokens("abcdef".split(""), "uvwxyz".split(""), (x) => x, 2);
    expect(ops.rough).toBe(true);
    expect(apply(ops)).toEqual({ a: "abcdef".split(""), b: "uvwxyz".split("") });
    expect(diffTokens(["a"], ["b"]).rough).toBeUndefined();
  });

  it("handles empty sides", () => {
    expect(diffTokens([], ["x"], (x) => x)).toEqual([{ t: "+", b: "x" }]);
    expect(diffTokens(["x"], [], (x) => x)).toEqual([{ t: "-", a: "x" }]);
    expect(diffLines("", "")).toEqual([]);
  });

  it("pairs changed lines and counts them", () => {
    const rows = diffLines("one\ntwo\nthree", "one\n2\nthree\nfour");
    expect(rows.map((r) => r.t)).toEqual(["=", "~", "=", "+"]);
    expect(rows[1]).toMatchObject({ a: "two", b: "2", an: 2, bn: 2 });
    expect(countRows(rows)).toEqual({ added: 1, removed: 0, changed: 1, same: 2 });
  });

  it("ignores capitals and extra spaces when asked", () => {
    expect(countRows(diffLines("Hello  world", "hello world", { ignoreCase: true, ignoreSpace: true })).same).toBe(1);
    expect(countRows(diffLines("Hello", "hello")).changed).toBe(1);
  });

  it("marks the changed words", () => {
    const { left, right } = diffWords("the cat sat", "the dog sat");
    expect(left.filter((p) => p.t === "-").map((p) => p.s)).toEqual(["cat"]);
    expect(right.filter((p) => p.t === "+").map((p) => p.s)).toEqual(["dog"]);
    const j = diffWords("Shipping costs are not refunded.", "We also refund shipping if faulty.");
    expect(j.left.filter((p) => p.t === "-")).toHaveLength(1);
    expect(j.merged.map((p) => p.t).join("")).toBe("-+=");
  });

  it("writes a unified diff", () => {
    const out = unifiedDiff(diffLines("a\nb\nc", "a\nB\nc"));
    expect(out).toBe("--- Original\n+++ Changed\n@@ -1,3 +1,3 @@\n a\n-b\n+B\n c\n");
    expect(unifiedDiff(diffLines("same", "same"))).toBe("");
  });
});

describe("regex", () => {
  it("finds every match with groups and names", () => {
    const { matches } = findMatches(String.raw`(?<year>\d{4})-(\d{2})`, "g", "2026-12 and 2027-01");
    expect(matches.map((m) => m.text)).toEqual(["2026-12", "2027-01"]);
    expect(matches[0].groups).toEqual(["2026", "12"]);
    expect(matches[0].names).toEqual({ 1: "year" });
  });

  it("finds only the first without g, and doesn't loop on empty matches", () => {
    expect(findMatches("a", "", "aaa").matches.length).toBe(1);
    expect(findMatches("x*", "g", "abc").matches.length).toBe(4);
    expect(findMatches("a", "g", "aaaa", 2)).toMatchObject({ more: true });
  });

  it("says what's wrong with a broken pattern", () => {
    const r = compile("(abc", "g");
    expect("error" in r && r.error).toMatch(/^That pattern doesn't work: /);
    expect("re" in compile("abc", "gi")).toBe(true);
  });

  it("reads a pattern in plain words", () => {
    const e = explain(String.raw`^\d+(?:px)?$`);
    expect(e.map(([p]) => p)).toEqual(["^", "\\d", "+", "(?:", "px", ")", "?", "$"]);
    expect(e[1][1]).toBe("a digit, 0 to 9");
    expect(explain("(a)(b)").filter(([, m]) => m.startsWith("start of group")).map(([, m]) => m)).toEqual(["start of group 1", "start of group 2"]);
  });

  it("copies as a JavaScript literal", () => {
    expect(asLiteral("a/b", "gi")).toBe("/a\\/b/gi");
    expect(asLiteral("a\\/b", "")).toBe("/a\\/b/");
  });
});

describe("jwt", () => {
  const now = 1_800_000_000;
  const payload = { sub: "user_1", iat: now - 60, exp: now + 3 * 3600 };

  it("decodes and checks an HS256 token", async () => {
    const token = await signHs({ alg: "HS256", typ: "JWT" }, payload, "localtab-demo");
    const d = decodeJwt(`Bearer ${token}`);
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    expect(d.payload.sub).toBe("user_1");
    expect(await verifyJwt(d.parts, "HS256", "localtab-demo")).toEqual({ ok: true, valid: true });
    expect(await verifyJwt(d.parts, "HS256", "wrong")).toEqual({ ok: true, valid: false });
    expect(status(d.payload, now)).toEqual({ tone: "ok", text: "Valid, expires in 3 hours" });
    expect(status({ exp: now - 7200 }, now).text).toBe("Expired 2 hours ago");
  });

  it("checks RS256 and ES256 with a PEM or JWK public key", async () => {
    for (const [alg, params] of [
      ["RS256", { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }],
      ["ES256", { name: "ECDSA", namedCurve: "P-256" }],
    ] as const) {
      const pair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair;
      const hp = `${b64uEncode(JSON.stringify({ alg }))}.${b64uEncode(JSON.stringify(payload))}`;
      const sig = await crypto.subtle.sign(alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : { name: "RSASSA-PKCS1-v1_5" }, pair.privateKey, new TextEncoder().encode(hp));
      const parts = `${hp}.${bytesToB64u(sig)}`.split(".") as [string, string, string];
      const spki = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey))));
      const pem = `-----BEGIN PUBLIC KEY-----\n${spki.match(/.{1,64}/g)!.join("\n")}\n-----END PUBLIC KEY-----`;
      expect(await verifyJwt(parts, alg, pem)).toEqual({ ok: true, valid: true });
      const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
      expect(await verifyJwt(parts, alg, JSON.stringify({ keys: [{ ...jwk, kid: "k1" }] }), "k1")).toEqual({ ok: true, valid: true });
    }
  });

  it("explains tokens it can't read", () => {
    expect(decodeJwt("a.b")).toMatchObject({ ok: false, error: "Not a JWT: it needs 3 parts split by dots, and this has 2." });
    expect(decodeJwt("a.b.c.d.e")).toMatchObject({ ok: false });
    expect(decodeJwt("!!!.e30.x")).toMatchObject({ ok: false, error: expect.stringMatching(/header/) });
    expect(relative(now + 90, now)).toBe("in 2 minutes");
  });
});

describe("uuid", () => {
  it("makes valid v4 and v7 ids, v7 in order", () => {
    expect(uuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const ids = Array.from({ length: 50 }, () => uuidV7(1_800_000_000_000));
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(50);
    expect(v7Time(ids[0])!.getTime()).toBe(1_800_000_000_000);
  });

  it("formats a list", () => {
    const ids = ["0190a5b2-0000-7000-8000-00000000000a", "0190a5b2-0000-7000-8000-00000000000b"];
    expect(formatList(ids, { upper: true, hyphens: false, quoted: true })).toBe('"0190A5B200007000800000000000000A",\n"0190A5B200007000800000000000000B"');
    expect(formatList(ids, { upper: false, hyphens: true, quoted: false })).toBe(ids.join("\n"));
  });
});

describe("time", () => {
  it("reads seconds, ms, µs and ns by length", () => {
    expect(parseTimestamp("1800000000")).toEqual({ ms: 1_800_000_000_000, unit: "seconds" });
    expect(parseTimestamp("1800000000123")).toEqual({ ms: 1_800_000_000_123, unit: "milliseconds" });
    expect(parseTimestamp("1800000000123456")?.unit).toBe("microseconds");
    expect(parseTimestamp("1800000000123456789")?.ms).toBe(1_800_000_000_123);
    expect(parseTimestamp("abc")).toBeNull();
  });

  it("lists zones by their current names", () => {
    expect(modernZone("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(allZones()[0]).toBe("UTC");
    expect(allZones()).not.toContain("Asia/Calcutta");
  });

  it("converts between zones, across summer time", () => {
    const ms = Date.UTC(2026, 6, 1, 12, 0, 0);
    expect(offsetMinutes(ms, "Europe/London")).toBe(60);
    expect(offsetMinutes(ms, "Asia/Kuala_Lumpur")).toBe(480);
    expect(offsetMinutes(Date.UTC(2026, 0, 1), "America/New_York")).toBe(-300);
    expect(partsIn(ms, "Asia/Tokyo")).toMatchObject({ hour: 21, day: 1 });
    expect(fromParts({ year: 2026, month: 7, day: 1, hour: 13, minute: 0, second: 0 }, "Europe/London")).toBe(ms);
  });

  it("writes every format", () => {
    const ms = Date.UTC(2026, 11, 16, 6, 30, 0);
    const f = Object.fromEntries(formats(ms, "Asia/Kuala_Lumpur", ms));
    expect(f["Seconds"]).toBe(String(ms / 1000));
    expect(f["ISO 8601 (UTC)"]).toBe("2026-12-16T06:30:00.000Z");
    expect(f["ISO 8601, this zone"]).toBe("2026-12-16T14:30:00+08:00");
    expect(f["RFC 2822"]).toBe("Wed, 16 Dec 2026 14:30:00 +0800");
    expect(f["Day of the year"]).toBe("350 of 365");
    expect(f["Relative"]).toBe("now");
    expect(isoWeek({ year: 2027, month: 1, day: 1, hour: 0, minute: 0, second: 0 })).toEqual({ week: 53, year: 2026 });
  });
});

describe("lorem", () => {
  it("is the same for the same seed and starts with Lorem ipsum when asked", () => {
    const o = { kind: "paragraphs" as const, count: 3, words: "latin" as const, start: true, seed: 7 };
    expect(lorem(o)).toEqual(lorem(o));
    expect(lorem(o)).toHaveLength(3);
    expect(lorem(o)[0]).toMatch(/^Lorem ipsum dolor sit amet, consectetur adipiscing elit\. /);
    expect(lorem({ ...o, seed: 8 })).not.toEqual(lorem(o));
  });

  it("counts words and sentences", () => {
    expect(lorem({ kind: "words", count: 12, words: "english", start: false, seed: 3 })[0].split(" ")).toHaveLength(12);
    expect(lorem({ kind: "sentences", count: 4, words: "latin", start: false, seed: 3 })[0].match(/\./g)).toHaveLength(4);
    expect(lorem({ kind: "words", count: 2, words: "latin", start: true, seed: 3 })[0]).toBe("Lorem ipsum");
  });

  it("writes HTML and Markdown", () => {
    expect(loremOut(["One two.", "Three."], "html")).toBe("<p>One two.</p>\n<p>Three.</p>");
    expect(loremOut(["One two three four five."], "markdown", true)).toBe("## One two three four\n\nOne two three four five.");
  });
});
