/**
 * The files to save for a component, as the component page's file browser lists them and as its
 * "Download all" zip holds them: the component's own Blade file and the parts it uses. Two things
 * are shown only: the lines for the icons it draws (a ui-icons.min.svg in the zip would replace
 * yours) and its example controller.
 */
import { SPRITE_FILE, symbolFor } from "../icons/sprite";
import { UI_COMPONENTS, filesFor, type UiComponent } from "./components";
import { iconsIn, svg } from "./components/icons";
import { TOOLTIP_LOOK, tooltipPreview } from "./components/tooltip";
import { ICON_DATA } from "./icon-data";

/** The icons these components draw by themselves: with them in your file, no component has a gap. */
export function builtInIcons(components: UiComponent[] = UI_COMPONENTS): string[] {
  return [...new Set(components.flatMap((c) => [...iconsIn(c.source), ...(c.icons ?? [])]))].sort();
}

export type FileSection = "This component" | "Its parts" | "Shared" | "Icons" | "Example";
export const FILE_SECTIONS: FileSection[] = ["This component", "Its parts", "Shared", "Icons", "Example"];

export interface ComponentFile {
  /** Where it goes in a Laravel app, or a description for the example. */
  path: string;
  /** The file name shown in the list. */
  label: string;
  code: string;
  section: FileSection;
  /** For Shared files: how many components outside this one use it too. */
  others?: number;
  /** In the zip. The icon lines and the example controller aren't. */
  inZip: boolean;
  /** For the icon lines: the names in them. */
  icons?: string[];
  /** HTML that shows what the file draws. A file without it is shown as code only. */
  preview?: { html: string; minHeight?: number };
}

/** A component's file draws what its first example shows. */
function drawn(c: UiComponent): ComponentFile["preview"] {
  const e = c.examples[0];
  return { html: e.demo === "tooltip" ? tooltipPreview(TOOLTIP_LOOK, true) : (e.preview ?? e.html), minHeight: e.minHeight };
}

const iconGrid = (names: string[]) => `<div class="d-flex flex-wrap gap-4">${names.map((n) => `<div class="text-center small">${svg(n)}<div class="mt-1">${n}</div></div>`).join("")}</div>`;

/** Components that use a file but aren't part of this component (so a reader may have it already). */
function usersOutside(fileId: string, mine: Set<string>): number {
  return UI_COMPONENTS.filter((o) => !mine.has(o.id) && filesFor(o).some((f) => f.id === fileId)).length;
}

export function componentFiles(c: UiComponent): ComponentFile[] {
  const parts = filesFor(c);
  const mine = new Set(parts.map((p) => p.id));
  const out: ComponentFile[] = parts.map((p) => {
    const others = p.id === c.id ? 0 : usersOutside(p.id, mine);
    return {
      path: `resources/views/components/pt/${p.id}.blade.php`,
      label: `${p.id}.blade.php`,
      code: p.source,
      section: p.id === c.id ? "This component" : others > 0 ? "Shared" : "Its parts",
      ...(others > 0 ? { others } : {}),
      inZip: true,
      preview: drawn(p),
    };
  });
  const icons = [...new Set([...c.examples.flatMap((e) => iconsIn(e.blade)), ...parts.flatMap((p) => [...iconsIn(p.source), ...(p.icons ?? [])])])].sort();
  if (icons.length) {
    const code = `${icons.map((n) => symbolFor(n, ICON_DATA[n], true).symbol).join("\n")}\n`;
    out.push({ path: `public/${SPRITE_FILE}`, label: SPRITE_FILE, code, section: "Icons", inZip: false, icons, preview: { html: iconGrid(icons) } });
  }
  if (c.usage) {
    const label = c.usageLabel ?? "Controller and routes";
    out.push({ path: `Example: ${label.toLowerCase()}`, label, code: c.usage, section: "Example", inZip: false, preview: c.usagePreview });
  }
  return out.sort((a, b) => FILE_SECTIONS.indexOf(a.section) - FILE_SECTIONS.indexOf(b.section));
}
