/**
 * Link cleaning: removes the tracking bits that sites and apps add to links (utm_, fbclid and the like),
 * keeps the parts a page needs, and opens redirect links from Google, Facebook and others.
 * Nothing is looked up online: it only reads the link itself.
 */

export interface CleanOptions {
  /** Turn redirect links (google.com/url?q=…, l.facebook.com/l.php?u=…) into the real address. */
  unwrap: boolean;
  /** Remove everything after "?", not only tracking. */
  all: boolean;
}

export const CLEAN_DEFAULTS: CleanOptions = { unwrap: true, all: false };

export interface Cleaned {
  /** The link as found. */
  from: string;
  /** The clean link. */
  to: string;
  /** What was removed: parameter names, "redirect", "ref path" or "tracking #". */
  removed: string[];
}

/** Tracking parameters every site can carry. */
const TRACKING = new Set([
  "fbclid", "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "gad_source", "msclkid", "yclid", "twclid", "ttclid", "li_fat_id",
  "igshid", "igsh", "mc_cid", "mc_eid", "_hsenc", "_hsmi", "__hssc", "__hstc", "__hsfp", "hsctatracking", "mkt_tok",
  "oly_anon_id", "oly_enc_id", "vero_id", "vero_conv", "wickedid", "_ga", "_gl", "ref_src", "ref_url", "srsltid",
  "epik", "rdt_cid", "s_cid", "sc_cid", "spm", "scm", "trk", "trkCampaign", "sr_share", "mibextid", "share_id",
]);
const TRACKING_PREFIX = /^(utm_|pk_|mtm_|matomo_|hsa_|stm_|_bta_|vgo_ee)/i;

/** Share codes that only mean something on one site. YouTube's t= is the start time, so it stays. */
const BY_SITE: [RegExp, string[]][] = [
  [/(^|\.)(youtube\.com|youtu\.be)$/, ["si", "feature", "pp", "ab_channel"]],
  [/(^|\.)spotify\.com$/, ["si", "context", "nd", "dlsi"]],
  [/(^|\.)(x\.com|twitter\.com)$/, ["s", "t"]],
  [/(^|\.)instagram\.com$/, ["igsh", "igshid", "img_index", "utm_source"]],
  [/(^|\.)tiktok\.com$/, ["_r", "_t", "is_from_webapp", "sender_device", "is_copy_url", "share_app_id", "social_sharing"]],
  [/(^|\.)facebook\.com$/, ["mibextid", "rdid", "share_url"]],
  [/(^|\.)linkedin\.com$/, ["trackingId", "refId", "lipi", "midToken", "midSig", "trk", "trkEmail", "eid", "otpToken"]],
  [/(^|\.)reddit\.com$/, ["share_id", "rdt", "utm_name"]],
  [/(^|\.)amazon\.[a-z.]+$/, ["ref", "ref_", "pd_rd_w", "pd_rd_wg", "pd_rd_r", "pd_rd_i", "pf_rd_p", "pf_rd_r", "content-id", "psc", "smid", "spLa", "sprefix", "crid", "dib", "dib_tag", "qid", "sr", "th"]],
  [/(^|\.)aliexpress\.[a-z.]+$/, ["spm", "scm", "pvid", "algo_pvid", "algo_exp_id", "aff_platform", "aff_trace_key", "sk", "gps-id", "pdp_npi", "pdp_ext_f"]],
];

/** Redirect pages: [host, path start, the parameters that may hold the real address]. */
const REDIRECTS: [RegExp, string, string[]][] = [
  [/(^|\.)google\.[a-z.]+$/, "/url", ["q", "url"]],
  [/^(l|lm)\.facebook\.com$/, "/l.php", ["u"]],
  [/^l\.instagram\.com$/, "/", ["u"]],
  [/^l\.messenger\.com$/, "/l.php", ["u"]],
  [/^out\.reddit\.com$/, "/", ["url"]],
  [/^(www\.)?youtube\.com$/, "/redirect", ["q"]],
  [/^(www\.)?linkedin\.com$/, "/safety/go", ["url"]],
  [/^t\.umblr\.com$/, "/redirect", ["z"]],
  [/^(www\.)?bing\.com$/, "/ck/a", ["u"]],
];

const siteRules = (host: string) => BY_SITE.filter(([re]) => re.test(host)).flatMap(([, keys]) => keys);

/** Clean one link. Returns null for text that isn't a web address. */
export function cleanUrl(raw: string, o: CleanOptions = CLEAN_DEFAULTS): Cleaned | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const removed: string[] = [];

  if (o.unwrap) {
    for (let hops = 0; hops < 3; hops++) {
      const r = REDIRECTS.find(([host, path]) => host.test(u.hostname) && u.pathname.startsWith(path));
      const target = r?.[2].map((k) => u.searchParams.get(k)).find((v) => v && /^https?:\/\//i.test(v));
      if (!target) break;
      try {
        u = new URL(target);
        if (!removed.includes("redirect")) removed.push("redirect");
      } catch {
        break;
      }
    }
  }

  const site = siteRules(u.hostname.toLowerCase());
  for (const k of [...new Set(u.searchParams.keys())]) {
    if (o.all || TRACKING.has(k) || TRACKING.has(k.toLowerCase()) || TRACKING_PREFIX.test(k) || site.includes(k)) {
      removed.push(k);
      u.searchParams.delete(k);
    }
  }

  // Amazon puts tracking in the path too: /dp/B0ABC12345/ref=sr_1_3 → /dp/B0ABC12345
  if (/(^|\.)amazon\.[a-z.]+$/.test(u.hostname)) {
    const m = u.pathname.match(/^(.*?\/(?:dp|gp\/product)\/[A-Z0-9]{10})(\/.*)$/i);
    if (m && /\/ref=/.test(m[2])) {
      u.pathname = m[1];
      removed.push("ref path");
    }
  }

  // Tracking after #, like #xtor=… or Matomo's #pk_campaign=…, but never a page's own anchor.
  if (/^#(xtor=|pk_|mtm_|utm_)/i.test(u.hash)) {
    u.hash = "";
    removed.push("tracking #");
  }

  // Keep the link the way it was written when nothing changed (new URL() adds a trailing / to bare hosts).
  if (!removed.length) return { from: raw, to: raw, removed };
  let to = u.toString();
  if (!u.search) to = to.replace(/\?(?=#|$)/, "");
  if (!/^https?:\/\/[^/?#]+\//i.test(raw) && u.pathname === "/" && !u.search && !u.hash) to = to.replace(/\/$/, "");
  return { from: raw, to, removed: [...new Set(removed)] };
}

/**
 * Web addresses in free text: http(s) links and bare www. links. Stops at spaces, quotes and angle brackets,
 * then drops punctuation that ends a sentence, and a ")" that closes a bracket opened before the link.
 */
const FIND = /\b(?:https?:\/\/|www\.)[^\s<>"'`{}|\\^]+/gi;

function trimEnd(link: string) {
  let s = link;
  for (;;) {
    const last = s.at(-1);
    if (!last) return s;
    if (".,;:!?*".includes(last)) s = s.slice(0, -1);
    else if (last === ")" && (s.match(/\(/g)?.length ?? 0) < (s.match(/\)/g)?.length ?? 0)) s = s.slice(0, -1);
    else if (last === "]" && !s.includes("[")) s = s.slice(0, -1);
    else return s;
  }
}

export interface Found {
  /** Where the link starts in the text. */
  index: number;
  /** The link as written. */
  text: string;
  /** A full address: https:// added to www. links, &amp; turned into &. */
  url: string;
}

/** Every link in a text, in order. */
export function findLinks(text: string): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(FIND)) {
    const t = trimEnd(m[0]);
    if (t.length < 8) continue;
    const url = (/^www\./i.test(t) ? `https://${t}` : t).replace(/&amp;/gi, "&");
    out.push({ index: m.index!, text: t, url });
  }
  return out;
}

export interface CleanTextResult {
  text: string;
  links: Cleaned[];
  /** Tracking parts removed in all. */
  parts: number;
}

/** Clean every link in a text. The rest of the text stays exactly as it was. */
export function cleanText(text: string, o: CleanOptions = CLEAN_DEFAULTS): CleanTextResult {
  const links: Cleaned[] = [];
  let out = "";
  let at = 0;
  for (const f of findLinks(text)) {
    const c = cleanUrl(f.url, o);
    out += text.slice(at, f.index);
    at = f.index + f.text.length;
    if (!c) {
      out += f.text;
      continue;
    }
    links.push({ ...c, from: f.text });
    // A www. link stays without https:// when nothing changed.
    out += c.removed.length ? c.to : f.text;
  }
  out += text.slice(at);
  return { text: out, links, parts: links.reduce((a, l) => a + l.removed.length, 0) };
}
