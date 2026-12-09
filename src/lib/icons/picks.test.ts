import { describe, expect, it } from "vitest";
import type { Icon } from "./library";
import { add, cleanPicks, newLines, openFile, pickedFile, startPicks, toggle } from "./picks";

const icon = (name: string, aliases: string[] = []): Icon => ({ name, aliases, inner: `<path d="M${name.length} 0h1" />`, tags: [], categories: [] });
const trash = icon("trash", ["trash-2"]);
const save = icon("save");
const ICONS = [trash, save];

describe("ticked icons", () => {
  it("use the name that was asked for, older names too", () => {
    const p = startPicks(["trash-2"]);
    expect(pickedFile(p, ICONS)).toContain('id="ui-i-trash-2"');
    // Its tile counts as ticked, so unticking the tile takes the older name out as well.
    expect(toggle(p, trash).names).toEqual([]);
    expect(toggle(toggle(p, trash), trash).names).toEqual(["trash"]);
    expect(add(p, ["save", "trash-2"]).names).toEqual(["trash-2", "save"]);
  });

  it("keep an opened file's drawings, and your own symbols", () => {
    const mine = '<symbol id="ui-i-save" viewBox="0 0 24 24"><path d="M7 7h7"/></symbol>';
    const logo = '<symbol id="logo"><path d="M0 0h9"/></symbol>';
    const p = openFile(`<svg>${mine}${logo}</svg>`)!;
    expect(p.names).toEqual(["save"]);
    const more = toggle(p, trash);
    expect(pickedFile(more, ICONS)).toContain(mine);
    expect(pickedFile(more, ICONS)).toContain(logo);
    // Only the new one needs pasting.
    expect(newLines(more, ICONS)).toBe('<symbol id="ui-i-trash" viewBox="0 0 256 256" fill="currentColor" stroke="none"><path d="M5 0h1"/></symbol>');
    expect(openFile("body { color: red }")).toBeNull();
  });

  it("survive damaged storage and unknown names", () => {
    expect(cleanPicks({ names: ["save", "save", 3 as unknown as string], kept: null as never })).toEqual({ names: ["save"], kept: {}, others: [] });
    expect(pickedFile(startPicks(["nope", "constructor"]), ICONS)).not.toContain("<symbol");
  });
});
