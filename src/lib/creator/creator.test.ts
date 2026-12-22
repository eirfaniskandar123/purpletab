import { describe, expect, it } from "vitest";
import { firmUp, maskEdges } from "./cutout";
import { drawSlide, fromText, listItems, type Look, MAX_SLIDES, newSlide, sampleSlides, type Slide, slideNotes, toText } from "./carousel";
import { captionsText, cleanPlan, emptyPlan, movePost, photoName, planIcs, type Post, schedule, setPosted } from "./feed";
import { fitText, oneLine } from "./fit";
import { isMarked, photoBox, SAMPLE_THUMBS, TH_H, TH_W, thumbChecks } from "./thumbnail";

/** Every letter is half as wide as the text is tall. */
const half = (size: number) => (t: string) => [...t].length * size * 0.5;

describe("text that fits a box", () => {
  it("shrinks until the words fit, and keeps typed line breaks", () => {
    const f = fitText("30 days with no sun", { width: 600, height: 450, largest: 190 }, half);
    expect(f.lines.length * f.lead).toBeLessThanOrEqual(450);
    for (const l of f.lines) expect(half(f.size)(l)).toBeLessThanOrEqual(600);
    expect(f.lines.join(" ")).toBe("30 days with no sun");
    expect(fitText("One\ntwo", { width: 900, height: 400, largest: 40 }, half).lines).toEqual(["One", "two"]);
  });

  it("doesn't cut a long word in two when a smaller size fits it", () => {
    expect(fitText("Photosynthesis", { width: 300, height: 300, largest: 120 }, half).lines).toEqual(["Photosynthesis"]);
  });

  it("breaks Chinese text, and says when words don't fit", () => {
    expect(fitText("如何让虎尾兰活下来", { width: 200, height: 400, largest: 80 }, half).lines.length).toBeGreaterThan(1);
    const f = fitText("word ".repeat(400), { width: 200, height: 100, largest: 60, smallest: 20 }, half);
    expect(f.cut).toBe(true);
    expect(f.lines.at(-1)).toMatch(/…$/);
    expect(oneLine("a very long name", 40, half(10))).toMatch(/…$/);
  });
});

describe("carousel text", () => {
  const same = (s: Slide[]) => s.map(({ kind, title, body, photo }) => ({ kind, title, body, photo }));
  const photo = { width: 1, height: 1 } as unknown as HTMLCanvasElement;
  const deck = () => sampleSlides().map((s) => (s.kind === "photo" ? { ...s, photo } : s));

  it("gives the same slides back", () => {
    const s = deck();
    expect(same(fromText(toText(s), s).slides)).toEqual(same(s));
  });

  it("keeps photos and kinds on the right slides when one is added in front", () => {
    const s = deck();
    const { slides } = fromText(toText(s).replace("Water every", "Start here\nwith this\n\nWater every"), s);
    expect(slides).toHaveLength(8);
    expect(slides[1]).toMatchObject({ kind: "point", title: "Start here" });
    expect(slides.find((x) => x.photo)?.title).toBe("Give it room");
    expect(slides.map((x) => x.kind)).toEqual(["cover", "point", "point", "point", "photo", "list", "quote", "end"]);
  });

  it("keeps the photo while its words change, and when it's cut and pasted", () => {
    const s = deck();
    const typed = fromText(toText(s).replace("Give it room", "Give it more room"), s).slides;
    expect(typed[3]).toMatchObject({ title: "Give it more room", kind: "photo", photo });
    const without = fromText(toText(s.filter((x) => x.kind !== "photo")), s).slides;
    expect(without.some((x) => x.photo)).toBe(false);
    const back = fromText(`${toText(without)}\n\n${toText([s[3]])}`, without, s).slides;
    expect(back.at(-1)).toMatchObject({ kind: "photo", photo });
  });

  it("keeps a kind picked by hand", () => {
    const s = [newSlide("quote", "No quote marks here", "Aina"), newSlide("point", "Two", "")];
    expect(fromText(`${toText(s)}\n\nThree`, s).slides[0].kind).toBe("quote");
  });

  it("guesses kinds in new text, and again as it grows", () => {
    const one = fromText("Five tips\nfor plants\n\nTools\n- Can\n- Pot\n\n“Nice”\n\nThanks", deck()).slides;
    expect(one.map((x) => x.kind)).toEqual(["cover", "list", "quote", "end"]);
    expect(one.some((x) => x.photo)).toBe(false);
    const two = fromText(`${toText(one)}\n\nBye`, one).slides;
    expect(two.map((x) => x.kind)).toEqual(["cover", "list", "quote", "point", "end"]);
  });

  it("keeps an empty line inside a slide's text, and a slide with no title, as one slide", () => {
    const s = [newSlide("point", "One", "first\n\nsecond"), newSlide("photo", "", "", { photo })];
    const { slides } = fromText(toText(s), s);
    expect(slides).toHaveLength(2);
    expect(slides[1]).toMatchObject({ kind: "photo", title: "", photo });
  });

  it("says how many slides were left out", () => {
    const r = fromText(Array.from({ length: 23 }, (_, i) => `Slide ${i}`).join("\n\n"), []);
    expect(r.slides).toHaveLength(MAX_SLIDES);
    expect(r.left).toBe(3);
    expect(fromText("", []).slides).toHaveLength(1);
    expect(listItems("- a\n• b\nc\n")).toEqual(["a", "b", "c"]);
  });

  it("notes hard to read colours and missing photos", () => {
    const look: Look = { shape: "4:5", bg: "#ffffff", ink: "#eeeeee", accent: "#000000", deco: "none", numbers: true, arrow: true, name: "", size: 100 };
    const s = [newSlide("photo", "A", ""), newSlide("photo", "B", "")];
    expect(slideNotes(s, 0, look, null).join(" ")).toMatch(/hard to read.*Slides 1 and 2 have no photo/);
    expect(typeof drawSlide).toBe("function");
  });
});

describe("thumbnail", () => {
  const t = SAMPLE_THUMBS[0];
  const row = (x: number, y: number, w = 300, h = 120) => ({ words: { x, y, w, h }, photo: null, rows: [{ x, y, w, h }], size: 120, cut: false });
  const bad = (...a: Parameters<typeof thumbChecks>) => thumbChecks(...a).filter((c) => !c.ok).map((c) => c.text).join(" ");

  it("finds marked words whatever their capitals and commas", () => {
    expect(isMarked("Sun!", "no sun")).toBe(true);
    expect(isMarked("30", "no sun")).toBe(false);
    expect(isMarked("!", "no !")).toBe(false);
  });

  it("checks length, size, contrast and the corner with the video length", () => {
    expect(bad(t, row(60, 180))).toBe("");
    expect(bad({ ...t, words: "one two three four five six" }, row(60, 180))).toMatch(/6 words is a lot/);
    expect(bad(t, { ...row(60, 180), size: 40 })).toMatch(/Too small/);
    expect(bad(t, row(900, 560))).toMatch(/video length covers/);
    expect(bad(t, row(1100, 100))).toMatch(/off the picture/);
    expect(bad({ ...t, style: "plain", ink: "#1a7a4a" }, row(60, 180))).toMatch(/get lost in the background/);
    expect(bad({ ...t, ink: "#000000" }, row(60, 180))).toMatch(/lighter colour/);
    expect(thumbChecks({ ...t, words: " " }, { words: null, photo: null, rows: [], size: 0, cut: false })).toEqual([{ ok: true, text: "No words. The picture does the work." }]);
  });

  it("stands a cut-out on the bottom edge and fills half with a whole photo", () => {
    for (const [w, h] of [[400, 1200], [1600, 700]]) {
      const cut = photoBox(t, w, h, true);
      expect(cut.y + cut.h).toBeCloseTo(TH_H + 24);
      const whole = photoBox(t, w, h, false);
      expect(whole.x).toBeLessThanOrEqual(TH_W / 2 + 0.01);
      expect(whole.x + whole.w).toBeGreaterThanOrEqual(TH_W - 0.01);
      expect(whole.h).toBeGreaterThanOrEqual(TH_H - 0.01);
    }
  });

  it("finds the edges of a cut-out, and nothing in an empty mask", () => {
    const a = new Uint8ClampedArray(100 * 100);
    expect(maskEdges(a, 100, 100)).toBeNull();
    a[505] = 255;
    expect(maskEdges(a, 100, 100)).toBeNull();
    for (let y = 20; y < 60; y++) for (let x = 30; x < 50; x++) a[y * 100 + x] = 255;
    expect(maskEdges(a, 100, 100, 40)).toMatchObject({ y: 5, h: 55 });
    expect([...firmUp(new Uint8ClampedArray([0, 30, 255]))]).toEqual([0, 0, 255]);
  });
});

describe("feed plan", () => {
  const post = (id: string, more: Partial<Post> = {}): Post => ({ id, pic: null, kind: "photo", caption: "", posted: false, part: 50, colour: "#112233", ...more });
  const plan = { ...emptyPlan("2027-01-04"), posts: [post("c"), post("b"), post("a"), post("z", { posted: true })] };
  const dates = (p: typeof plan, today = "2026-12-22") => Object.fromEntries([...schedule(p, today)].map(([k, v]) => [k, v.date]));

  it("puts the last planned post first, on the days picked", () => {
    expect(dates(plan)).toEqual({ a: "2027-01-04", b: "2027-01-06", c: "2027-01-08" });
    expect(schedule(plan, "2026-12-22").get("a")!.n).toBe(1);
    expect(dates({ ...plan, days: [0] })).toEqual({ a: "2027-01-10", b: "2027-01-17", c: "2027-01-24" });
  });

  it("never plans a post for a day that has passed", () => {
    const next = { ...plan, posts: setPosted(plan.posts, "a", true) };
    expect(next.posts.map((p) => p.id)).toEqual(["c", "b", "a", "z"]);
    expect(dates(next, "2027-01-05")).toEqual({ b: "2027-01-06", c: "2027-01-08" });
  });

  it("keeps planned and posted posts apart", () => {
    expect(movePost(plan.posts, 0, 2)!.map((p) => p.id)).toEqual(["b", "a", "c", "z"]);
    expect(movePost(plan.posts, 2, 3)).toBeNull();
    expect(movePost(plan.posts, 0, -1)).toBeNull();
  });

  it("writes the captions in posting order", () => {
    const p = { ...plan, posts: [post("b", { caption: "Second" }), post("a", { pic: "p1", caption: "First, with a line\nand another" })] };
    const t = captionsText(p, "2026-12-22", new Map([["p1", "01-window.jpg"]]), (d) => d);
    expect(t.indexOf("First")).toBeLessThan(t.indexOf("Second"));
    expect(t).toContain("1. 2027-01-04, 18:00\r\nPhoto: 01-window.jpg");
    expect(t).toContain("Photo, no photo yet");
    expect(photoName(3, 12, "a/b.jpg")).toBe("03-a-b.jpg");
  });

  it("makes one calendar event for each planned post, also just before midnight", () => {
    const ics = planIcs({ ...plan, time: "23:50" }, "2026-12-22", "Asia/Kuala_Lumpur", new Date("2026-12-22T00:00:00Z"));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics.match(/BEGIN:VCALENDAR/g)).toHaveLength(1);
    expect(ics).toContain("UID:a@localtab.cc");
    expect(ics).toContain("DTSTART:20270104T155000Z\r\nDTEND:20270104T160500Z");
  });

  it("reads a stored plan and leaves out what's broken", () => {
    expect(cleanPlan(null, "2026-12-22")).toBeNull();
    expect(cleanPlan({ posts: "x" }, "2026-12-22")).toBeNull();
    const p = cleanPlan({ posts: [post("z", { posted: true }), post("a"), post("a"), 4, { id: "q", kind: "no", part: 900, colour: "red" }], days: [9, 2, 2], start: "soon", time: "25:00" }, "2026-12-22")!;
    expect(p.posts.map((x) => x.id)).toEqual(["a", "q", "z"]);
    expect(p).toMatchObject({ days: [2], start: "2026-12-22", time: "18:00", shape: "3:4" });
    expect(p.posts[1]).toMatchObject({ kind: "photo", part: 50, colour: "#d9d5cc" });
  });
});
