import { describe, expect, it } from "vitest";
import { QUIET, qrMatrix, qrSvg, wifiText } from "./qr";

describe("QR codes", () => {
  it("keeps a 4-module quiet zone", () => {
    const m = qrMatrix("https://example.com", "M");
    expect(m.length).toBe(21 + 2 * QUIET + 4); // version 2 is 25 modules
    for (let i = 0; i < QUIET; i++) {
      expect(m[i].some(Boolean)).toBe(false);
      expect(m.map((r) => r[i]).some(Boolean)).toBe(false);
    }
  });

  it("explains text that doesn't fit", () => {
    expect(() => qrMatrix("x".repeat(5000), "H")).toThrow("too much for one QR code");
  });

  it("escapes Wi-Fi names and passwords", () => {
    expect(wifiText({ ssid: 'Cafe;"Free"', password: "a:b\\c,d", security: "WPA", hidden: false })).toBe('WIFI:T:WPA;S:Cafe\\;\\"Free\\";P:a\\:b\\\\c\\,d;;');
    expect(wifiText({ ssid: "Open", password: "x", security: "nopass", hidden: true })).toBe("WIFI:T:nopass;S:Open;H:true;;");
  });

  it("draws an SVG with merged runs", () => {
    const off = [false, false, false, false];
    const svg = qrSvg([[false, true, true, false], off, off, off], "#000", "#fff", 100);
    expect(svg).toContain('d="M1 0h2v1h-2z"');
    expect(svg).toContain('viewBox="0 0 4 4"');
  });
});
