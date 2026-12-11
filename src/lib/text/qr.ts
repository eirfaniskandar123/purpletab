import { encode } from "uqr";

export type Ecc = "L" | "M" | "Q" | "H";

/** Quiet zone in modules. The QR standard asks for 4; some scanners fail with less. */
export const QUIET = 4;

/** The QR code as rows of dark (true) and light modules, quiet zone included. Throws a plain message when the text is too long. */
export function qrMatrix(text: string, ecc: Ecc): boolean[][] {
  try {
    return encode(text, { ecc, border: QUIET }).data;
  } catch {
    throw new Error("That's too much for one QR code. Shorten the text, or pick a lower error correction.");
  }
}

/** Wi-Fi login in the format phone cameras read: WIFI:T:WPA;S:name;P:pass;; with \ ; , : " escaped. */
export function wifiText(o: { ssid: string; password: string; security: "WPA" | "WEP" | "nopass"; hidden: boolean }): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
  return `WIFI:T:${o.security};S:${esc(o.ssid)};${o.security === "nopass" ? "" : `P:${esc(o.password)};`}${o.hidden ? "H:true;" : ""};`;
}

/** A crisp SVG: one path, with each run of dark modules in a row drawn as one rectangle. */
export function qrSvg(m: boolean[][], fg: string, bg: string, pixels = 1024): string {
  const n = m.length;
  let d = "";
  m.forEach((row, y) => {
    for (let x = 0; x < n; x++) {
      if (!row[x]) continue;
      let w = 1;
      while (x + w < n && row[x + w]) w++;
      d += `M${x} ${y}h${w}v1h-${w}z`;
      x += w - 1;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${bg}"/><path fill="${fg}" d="${d}"/></svg>`;
}

/** Draw the code on a canvas of about `pixels` wide, using whole pixels per module so edges stay sharp. */
export function qrCanvas(m: boolean[][], fg: string, bg: string, pixels: number): HTMLCanvasElement {
  const n = m.length;
  const k = Math.max(1, Math.round(pixels / n));
  const c = document.createElement("canvas");
  c.width = c.height = n * k;
  const x = c.getContext("2d")!;
  x.fillStyle = bg;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg;
  m.forEach((row, y) => row.forEach((dark, i) => dark && x.fillRect(i * k, y * k, k, k)));
  return c;
}
