import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { BUTTON } from "./components/button";
import { TOOLTIP, TOOLTIP_LOOK, tooltipCode, tooltipColors, tooltipPreview } from "./components/tooltip";
import { uiCss } from "./css";
import { DARK_INK } from "./scale";
import { DEFAULT_UI } from "./settings";

describe("the tooltip's choices", () => {
  it("start as the first example, with only the classes it needs", () => {
    const { html, blade } = tooltipCode(TOOLTIP_LOOK);
    expect(TOOLTIP.examples[0].html).toBe(html);
    expect(TOOLTIP.examples[0].blade).toBe(blade);
    expect(html).toContain('<span class="ui-tooltip" data-tooltip="Copies the shop link">');
    expect(blade).toContain('<x-pt.tooltip text="Copies the shop link">');
  });

  it("each have a class that ui.css has, and a Blade option", () => {
    const { html, blade } = tooltipCode({ ...TOOLTIP_LOOK, placement: "left", align: "end", size: "lg", arrow: false, transition: "grow", background: "primary" });
    expect(html).toContain('class="ui-tooltip ui-tooltip-left ui-tooltip-end ui-tooltip-lg ui-tooltip-primary ui-tooltip-no-arrow ui-tooltip-grow"');
    expect(blade).toContain('placement="left" align="end" size="lg" color="primary" :arrow="false" transition="grow"');
    const css = uiCss(DEFAULT_UI);
    for (const name of html.match(/class="([^"]*)"/)![1].split(" ")) expect(css).toContain(`.${name}`);
  });

  it("write your own colours as variables, with a text colour that can be read", () => {
    const dark = tooltipCode({ ...TOOLTIP_LOOK, background: "#3b0764" });
    expect(dark.html).toContain('style="--ui-tooltip-bg: #3b0764; --ui-tooltip-color: #ffffff"');
    expect(dark.blade).toContain('bg="#3b0764" text-color="#ffffff"');
    const pale = tooltipCode({ ...TOOLTIP_LOOK, background: "#fde68a" });
    expect(pale.html).toContain(`--ui-tooltip-color: ${DARK_INK}`);
    const text = tooltipCode({ ...TOOLTIP_LOOK, textColor: "success" });
    expect(text.html).toContain('style="--ui-tooltip-color: var(--ui-success)"');
  });

  it("keep a hint with quotes and brackets in one piece", () => {
    const { html, blade } = tooltipCode({ ...TOOLTIP_LOOK, hint: 'Say "<b>hi</b>"' });
    expect(html).toContain('data-tooltip="Say &quot;&lt;b&gt;hi&lt;/b&gt;&quot;"');
    expect(blade).toContain(`text='Say "<b>hi</b>"'`);
  });

  it("hold the hint open in the preview only", () => {
    expect(tooltipPreview(TOOLTIP_LOOK, true)).toContain("ui-tooltip-open");
    expect(tooltipPreview(TOOLTIP_LOOK, false)).not.toContain("ui-tooltip-open");
    for (const e of TOOLTIP.examples) expect(`${e.html}${e.blade}`).not.toContain("ui-tooltip-open");
  });

  it("measure the two colours on screen", () => {
    expect(tooltipColors(TOOLTIP_LOOK, DEFAULT_UI, "light").ratio).toBeGreaterThan(15);
    expect(tooltipColors({ ...TOOLTIP_LOOK, background: "light", textColor: "white" }, DEFAULT_UI, "light").ratio).toBe(1);
  });

  it("are what a button with only an icon shows, in place of the browser's own hint", () => {
    const icon = BUTTON.examples.find((e) => e.id === "icon-only")!;
    expect(icon.html).toContain('class="ui-btn ui-btn-ghost ui-btn-icon ui-tooltip" aria-label="Edit" data-tooltip="Edit"');
    expect(icon.html).not.toContain("title=");
    expect(BUTTON.source).toContain('@if ($tip) data-tooltip="{{ $label }}" @else title="{{ $label }}" @endif');
  });

  it("stay in ui.css for icon buttons when the Tooltip component is left out", () => {
    expect(uiCss({ ...DEFAULT_UI, leaveOut: ["tooltip"] })).toContain(".ui-tooltip::after");
  });

  it("give no colour class to a colour of your own that has the name of a side", () => {
    const css = uiCss({ ...DEFAULT_UI, extraColors: [{ name: "right", hex: "#aa00aa" }] });
    const rules: string[] = [];
    postcss.parse(css).walkRules(".ui-tooltip-right", (r) => {
      rules.push(r.toString());
    });
    expect(rules.join("")).not.toContain("--ui-tooltip-bg");
  });
});
