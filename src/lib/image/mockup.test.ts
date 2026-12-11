import { describe, expect, it } from "vitest";
import { MAX_CONTENT, mockupLayout } from "./mockup";

describe("screenshot mockups", () => {
  it("adds a title bar above a browser screenshot", () => {
    const L = mockupLayout(1000, 600, { frame: "browser", padding: 0 });
    expect(L.bar).toBe(45);
    expect([L.W, L.H]).toEqual([1000, 645]);
    expect(L.screen).toMatchObject({ x: 0, y: 45, w: 1000, h: 600 });
  });

  it("puts an even bezel round a phone screenshot, plus padding", () => {
    const L = mockupLayout(400, 800, { frame: "phone", padding: 10 });
    expect(L.frame).toMatchObject({ w: 436, h: 836 });
    expect(L.screen).toMatchObject({ x: L.frame.x + 18, y: L.frame.y + 18 });
    expect(L.frame.x).toBe(84); // 10% of 836
    expect([L.W, L.H]).toEqual([436 + 168, 836 + 168]);
  });

  it("scales very large screenshots down", () => {
    const L = mockupLayout(5000, 2500, { frame: "plain", padding: 0 });
    expect(L.screen.w).toBe(MAX_CONTENT);
    expect(L.screen.h).toBe(1000);
  });
});
