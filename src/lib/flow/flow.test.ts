import { describe, expect, it } from "vitest";
import { addAfter, deleteNode, drawFlow, parseFlow, relabel, roughMeasure, SAMPLE_FLOW, serializeFlow, setDir } from "./flow";

const edgesOf = (src: string) =>
  parseFlow(src)
    .edges.map((e) => `${e.a}>${e.b}${e.label ? `:${e.label}` : ""}`)
    .join(" ");

describe("reading flowchart text", () => {
  it("reads the sample", () => {
    const m = parseFlow(SAMPLE_FLOW);
    expect(m.nodes.size).toBe(7);
    expect(m.edges).toHaveLength(8);
    expect(m.problems).toEqual([]);
    expect(m.nodes.get("signed")).toMatchObject({ shape: "diamond", label: "Signed in?" });
    expect(m.nodes.get("open")).toMatchObject({ shape: "pill", label: "Open the app" });
  });

  it("reads Mermaid's own first example, with ; and no spaces", () => {
    const src = "graph TD;\n    A-->B;\n    A-->C;\n    B-->D;\n    C-->D;";
    expect(edgesOf(src)).toBe("A>B A>C B>D C>D");
    expect(parseFlow(src).problems).toEqual([]);
  });

  it("reads |words| on arrows, & groups, and names with dashes", () => {
    const src = "flowchart LR\n  A[Start]-->|Yes|B(Go) ; B --> C & D\n  my-node --> A";
    const m = parseFlow(src);
    expect(m.dir).toBe("LR");
    expect(edgesOf(src)).toBe("A>B:Yes B>C B>D my-node>A");
    expect(m.nodes.get("B")?.shape).toBe("round");
  });

  it("reads dotted, thick and plain lines", () => {
    const m = parseFlow("graph TD\nA-.->B\nB==>C\nC---A\nA -. maybe .-> C");
    expect(m.edges.slice(0, 3).map((e) => [e.dotted, e.thick, e.plain])).toEqual([
      [true, undefined, undefined],
      [undefined, true, undefined],
      [undefined, undefined, true],
    ]);
  });

  it("reports lines it can't read, and skips styles once", () => {
    const m = parseFlow("flowchart TD\n  a[Start] --> b{OK?}\n  this is wrong\n  style a fill:#f00\n  classDef x fill:#0f0");
    expect(m.problems).toEqual([
      [3, "Couldn't read this line. Write it like: a[First step] --> b[Next step]"],
      [4, "Skipped: colours, styles and groups aren't drawn here."],
    ]);
    expect(m.nodes.size).toBe(2);
  });

  it("keeps notes out and quotes off", () => {
    const m = parseFlow('flowchart TD\n  %% just for me\n  a["Hello there"] --> b');
    expect(m.nodes.get("a")?.label).toBe("Hello there");
    expect(m.problems).toEqual([]);
  });
});

describe("editing from clicks", () => {
  it("relabels a box where it's defined", () => {
    const m = parseFlow(SAMPLE_FLOW);
    const out = relabel(SAMPLE_FLOW, m.nodes.get("files")!, "Your files");
    expect(out).toContain("files[Your files]");
    expect(parseFlow(out).nodes.get("files")?.label).toBe("Your files");
  });

  it("gives a label to a box that only had a name", () => {
    const src = "graph TD\nA-->B";
    const out = relabel(src, parseFlow(src).nodes.get("B")!, "Done (all) [x]");
    expect(parseFlow(out).nodes.get("B")?.label).toBe("Done all x");
  });

  it("adds a step or question after a box", () => {
    const r = addAfter(SAMPLE_FLOW, "q", "files");
    expect(r.id).toBe("s8");
    expect(r.src.split("\n").pop()).toBe("  files --> s8{Question?}");
    expect(addAfter("", "step", null).src).toBe("flowchart TD\n  s1[New step]");
  });

  it("deletes a box with its arrows", () => {
    const out = deleteNode(SAMPLE_FLOW, "error");
    const m = parseFlow(out);
    expect(m.nodes.has("error")).toBe(false);
    expect(m.edges.some((e) => e.a === "error" || e.b === "error")).toBe(false);
    expect(m.nodes.size).toBe(6);
  });

  it("writes the text back so it reads the same", () => {
    const m = parseFlow("graph LR\nA-.->|x|B\nB==>C\nC---A\nD");
    const again = parseFlow(serializeFlow(m));
    expect(serializeFlow(again)).toBe(serializeFlow(m));
    expect(again.nodes.has("D")).toBe(true);
  });

  it("switches direction", () => {
    expect(setDir(SAMPLE_FLOW, "LR").split("\n")[0]).toBe("flowchart LR");
    expect(setDir("graph TD;\nA-->B", "LR")).toBe("flowchart LR;\nA-->B");
    expect(setDir("a-->b", "LR")).toBe("flowchart LR\na-->b");
  });
});

describe("drawing", () => {
  it("draws every box and arrow, with text escaped", () => {
    const d = drawFlow(parseFlow('flowchart TD\n  a[<b>&</b>] --> b{OK?}\n  b -- Yes --> c\n  b -- No --> a'), {}, roughMeasure);
    expect(d.boxes).toBe(3);
    expect(d.arrows).toBe(3);
    expect(d.svg).toContain("&lt;b&gt;&amp;&lt;/b&gt;");
    expect(d.svg).not.toContain("<b>");
    expect((d.svg.match(/marker-end=/g) ?? []).length).toBe(3);
    expect(d.w).toBeGreaterThan(100);
  });

  it("lays left to right wider than tall", () => {
    const td = drawFlow(parseFlow("graph TD\nA-->B-->C-->D"), {}, roughMeasure);
    const lr = drawFlow(parseFlow("graph LR\nA-->B-->C-->D"), {}, roughMeasure);
    expect(td.h).toBeGreaterThan(td.w);
    expect(lr.w).toBeGreaterThan(lr.h);
  });

  it("copes with an empty chart, a self loop and a long chain", () => {
    expect(drawFlow(parseFlow(""), {}, roughMeasure).svg).toBe("");
    expect(drawFlow(parseFlow("graph TD\nA-->A"), {}, roughMeasure).boxes).toBe(1);
    const long = Array.from({ length: 400 }, (_, i) => `n${i} --> n${i + 1}`).join("\n");
    expect(drawFlow(parseFlow(long), {}, roughMeasure).boxes).toBe(401);
  });
});
