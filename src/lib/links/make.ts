/** Links people share: UTM-tagged links, WhatsApp chats, and email and text message links. */

export type Space = "_" | "-" | "%20";
export const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export interface UtmResult {
  ok: boolean;
  link: string;
  /** Tags the link had already, which were replaced. */
  replaced: UtmKey[];
  error?: string;
}

/** A tag value: trimmed, maybe lower case, spaces turned into _ or - (or kept, to be encoded as %20). */
export function utmValue(v: string, space: Space, lower: boolean) {
  let s = v.trim();
  if (lower) s = s.toLowerCase();
  return space === "%20" ? s.replace(/\s+/g, " ") : s.replace(/\s+/g, space);
}

/** Add UTM tags to a link, after any query it has and before its #anchor. */
export function buildUtm(url: string, tags: Partial<Record<UtmKey, string>>, space: Space = "_", lower = true): UtmResult {
  const raw = url.trim();
  if (!raw) return { ok: false, link: "", replaced: [], error: "Paste the link you want to share." };
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) throw new Error();
  } catch {
    return { ok: false, link: "", replaced: [], error: "That doesn't look like a web address. It should look like example.com/page." };
  }
  const replaced = UTM_KEYS.filter((k) => u.searchParams.has(`utm_${k}`));
  for (const k of replaced) u.searchParams.delete(`utm_${k}`);
  const add = UTM_KEYS.map((k) => [k, utmValue(tags[k] ?? "", space, lower)] as const).filter(([, v]) => v);
  const query = u.search.slice(1);
  const ours = add.map(([k, v]) => `utm_${k}=${encodeURIComponent(v)}`).join("&");
  const search = [query, ours].filter(Boolean).join("&");
  const link = `${u.origin}${u.pathname}${search ? `?${search}` : ""}${u.hash}`;
  return { ok: true, link, replaced };
}

/** Phone digits for a wa.me link. A number typed with + or 00 keeps its own country code. */
export function whatsappNumber(country: string, number: string) {
  const t = number.trim();
  if (/^(\+|00)/.test(t)) return t.replace(/^00/, "").replace(/\D/g, "");
  const national = t.replace(/\D/g, "").replace(/^0+/, "");
  if (!national) return "";
  return country.replace(/\D/g, "") + national;
}

/** A WhatsApp chat link. With no number, WhatsApp asks who to send the message to. */
export function whatsappLink(number: string, message: string) {
  const text = message.trim() ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${number}${text}`;
}

export interface MailParts {
  to: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  body?: string;
}

/** Addresses separated by commas, semicolons or spaces, as one comma list. */
const addresses = (s = "") =>
  s
    .split(/[\s,;]+/)
    .filter(Boolean)
    .join(",");

/** A mailto: link. Spaces become %20 (not +), which every email app reads. */
export function mailtoLink(p: MailParts) {
  const q = (
    [
      ["cc", addresses(p.cc)],
      ["bcc", addresses(p.bcc)],
      ["subject", p.subject ?? ""],
      ["body", (p.body ?? "").replace(/\r?\n/g, "\r\n")],
    ] as const
  )
    .filter(([, v]) => v.trim())
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `mailto:${addresses(p.to).split(",").map(encodeURIComponent).join(",").replace(/%40/g, "@")}${q ? `?${q}` : ""}`;
}

/** An sms: link. Phones read ?body=; the number keeps only digits and a leading +. */
export function smsLink(number: string, body: string) {
  const n = number.trim().replace(/(?!^\+)[^\d]/g, "");
  return `sms:${n}${body.trim() ? `?body=${encodeURIComponent(body)}` : ""}`;
}

export type LinkFormat = "link" | "html" | "md";

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The link as it is, as an HTML <a>, or as a Markdown link. */
export function formatLink(link: string, text: string, f: LinkFormat) {
  const label = text.trim() || link;
  if (f === "html") return `<a href="${escHtml(link)}">${escHtml(label)}</a>`;
  if (f === "md") return `[${label.replace(/([[\]\\])/g, "\\$1")}](${link.replace(/\)/g, "%29").replace(/ /g, "%20")})`;
  return link;
}
