import { describe, expect, it } from "vitest";
import { explainAccess, pickKind, recordingName } from "./record";

describe("recording", () => {
  it("records WebM where it can, and MP4 in browsers that only have that", () => {
    expect(pickKind(true, () => true)).toBe("video/webm;codecs=vp8,opus");
    expect(pickKind(true, (t) => t.includes("mp4"))).toBe("video/mp4");
    expect(pickKind(false, (t) => t.includes("mp4"))).toBe("audio/mp4");
    expect(pickKind(true, () => false)).toBeUndefined();
  });

  it("names files by what was recorded and when", () => {
    expect(recordingName("screen", new Date(2026, 0, 5, 9, 4))).toBe("screen-2026-01-05-0904");
  });

  it("says what to do when access fails", () => {
    expect(explainAccess("NotAllowedError", "screen")).toContain("Nothing was shared");
    expect(explainAccess("NotAllowedError", "voice")).toContain("blocked the microphone");
    expect(explainAccess("NotFoundError", "camera")).toContain("No camera was found");
    expect(explainAccess("TypeError", "screen")).toContain("can't record your screen");
  });
});
