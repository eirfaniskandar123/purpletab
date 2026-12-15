export type Codec = "url" | "base64" | "html" | "unicode" | "hex";

export const CODECS: { id: Codec; label: string; hint: string }[] = [
  { id: "url", label: "URL", hint: "For text in a web address or a query string. Spaces become %20." },
  { id: "base64", label: "Base64", hint: "Text as plain letters and digits, for data in emails, JSON or tokens. Reads the URL-safe kind too." },
  { id: "html", label: "HTML", hint: "Makes < > & and quotes safe to show on a web page." },
  { id: "unicode", label: "Unicode escapes", hint: "Accented letters and emoji as escape codes, the way JavaScript and JSON write them." },
  { id: "hex", label: "Hex", hint: "Each byte of the text as two hex digits, using UTF-8." },
];

export type Result = { ok: true; text: string } | { ok: false; error: string };

const utf8 = new TextEncoder();
const fromUtf8 = new TextDecoder("utf-8", { fatal: true });

function bytesToBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: String.fromCharCode(0xa0),
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  euro: "€",
  pound: "£",
  yen: "¥",
  cent: "¢",
  deg: "°",
  times: "×",
  divide: "÷",
  middot: "·",
  bull: "•",
  laquo: "«",
  raquo: "»",
};

export function encode(text: string, codec: Codec): string {
  switch (codec) {
    case "url":
      return encodeURIComponent(text);
    case "base64":
      return bytesToBase64(utf8.encode(text));
    case "html":
      return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
    case "unicode": {
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        out += c < 0x80 ? text[i] : "\\u" + c.toString(16).padStart(4, "0");
      }
      return out;
    }
    case "hex":
      return [...utf8.encode(text)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
  }
}

export function decode(text: string, codec: Codec): Result {
  try {
    switch (codec) {
      case "url":
        return { ok: true, text: decodeURIComponent(text) };
      case "base64": {
        const clean = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
        if (!/^[A-Za-z0-9+/]*$/.test(clean) || clean.length % 4 === 1) return { ok: false, error: "This isn't Base64. It can only have letters, digits, + and / (or - and _), with = at the end." };
        const bin = atob(clean + "=".repeat((4 - (clean.length % 4)) % 4));
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        try {
          return { ok: true, text: fromUtf8.decode(bytes) };
        } catch {
          return { ok: false, error: "This Base64 holds a file or other binary data, not text. To turn Base64 into an image, use Image to Base64." };
        }
      }
      case "html":
        return {
          ok: true,
          text: text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
            if (e[0] === "#") {
              const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
              return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
            }
            return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m;
          }),
        };
      case "unicode":
        return {
          ok: true,
          text: text
            .replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (m, h: string) => (parseInt(h, 16) <= 0x10ffff ? String.fromCodePoint(parseInt(h, 16)) : m))
            .replace(/\\u([0-9a-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
            .replace(/\\x([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))),
        };
      case "hex": {
        const clean = text.replace(/0x/gi, "").replace(/[\s,:-]+/g, "");
        if (!/^[0-9a-fA-F]*$/.test(clean)) return { ok: false, error: "This isn't hex. It can only have the digits 0 to 9 and the letters a to f." };
        if (clean.length % 2) return { ok: false, error: "Hex needs two digits for each byte, and one is missing." };
        const bytes = new Uint8Array(clean.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
        try {
          return { ok: true, text: fromUtf8.decode(bytes) };
        } catch {
          return { ok: false, error: "These bytes aren't UTF-8 text." };
        }
      }
    }
  } catch {
    return { ok: false, error: codec === "url" ? "This has a % that isn't followed by two hex digits, so it can't be decoded." : "This can't be decoded." };
  }
}
