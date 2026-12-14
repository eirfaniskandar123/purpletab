import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, headerRules, headersFile, RECORDER_PERMISSIONS, redirectsFile } from "./site-headers.mjs";

describe("Cloudflare _headers and _redirects", () => {
  it("stays inside Cloudflare's limits: 100 header rules, 2,000 characters a line, 1,000 a redirect", () => {
    expect(headerRules().length).toBeLessThanOrEqual(100);
    for (const line of headersFile().split("\n")) expect(line.length, line.slice(0, 60)).toBeLessThan(2000);
    for (const line of redirectsFile().split("\n")) expect(line.length).toBeLessThan(1000);
  });

  it("sets Cache-Control only on narrow paths, so values are never joined with a comma", () => {
    const all = headerRules().find((r) => r.path === "/*")!;
    expect(all.headers.map(([name]) => name)).not.toContain("Cache-Control");
  });

  it("removes the default Permissions-Policy before the recorder sets its own", () => {
    const text = headersFile();
    const recorder = text.slice(text.indexOf("\n/screen-recorder\n"));
    expect(text.indexOf("/*\n")).toBeLessThan(text.indexOf("\n/screen-recorder\n"));
    expect(recorder).toMatch(/^\n\/screen-recorder\n {2}! Permissions-Policy\n {2}Permissions-Policy: camera=\(self\)/);
    expect(recorder).toContain(RECORDER_PERMISSIONS);
  });

  it("allows Cloudflare Web Analytics and AdSense, and keeps eval and http out of the live site", () => {
    const csp = contentSecurityPolicy();
    expect(csp).toContain("https://static.cloudflareinsights.com");
    expect(csp).toContain("https://pagead2.googlesyndication.com");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(redirectsFile()).toContain("/theme-studio /theme-builder 301");
  });
});
