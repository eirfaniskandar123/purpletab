/**
 * The icons ticked on the Icons page. A tick is a name, which can be an icon's older name
 * (trash-2), because the file's symbol has to carry the name your code asks for. An opened file's
 * own drawings are kept and written back as they were. They are never shown on the page.
 */
import type { Icon } from "./library";
import { readSprite, spriteFile, symbolFor, type SpriteIcon } from "./sprite";

export interface Picks {
  names: string[];
  /** From an opened file: name to <symbol>. */
  kept: Record<string, string>;
  /** Symbols of your own, without a ui-i- id. */
  others: string[];
}

export const startPicks = (names: string[]): Picks => ({ names, kept: {}, others: [] });

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Whatever the browser saved, made safe to use. */
export function cleanPicks(raw: Partial<Picks>): Picks {
  const kept = raw.kept && typeof raw.kept === "object" ? Object.entries(raw.kept).filter(([, v]) => typeof v === "string") : [];
  return { names: [...new Set(strings(raw.names))], kept: Object.fromEntries(kept), others: strings(raw.others) };
}

export const findIcon = (icons: Icon[], name: string): Icon | undefined => icons.find((i) => i.name === name) ?? icons.find((i) => i.aliases.includes(name));

export const isTicked = (ticked: Set<string>, icon: Icon) => ticked.has(icon.name) || icon.aliases.some((a) => ticked.has(a));

export function toggle(p: Picks, icon: Icon): Picks {
  if (!isTicked(new Set(p.names), icon)) return { ...p, names: [...p.names, icon.name] };
  return { ...p, names: p.names.filter((n) => n !== icon.name && !icon.aliases.includes(n)) };
}

export const add = (p: Picks, names: string[]): Picks => ({ ...p, names: [...new Set([...p.names, ...names])] });

/** The whole library, plus any older names to keep (the components call some icons by those). */
export const allPicks = (icons: Icon[], extra: string[]): Picks => add(startPicks(icons.map((i) => i.name)), extra);

/**
 * Icons of one weight under their plain names, for a file that holds the whole library in that
 * weight. heart-bold is written as heart, so the pages that already ask for heart show it in bold.
 * The older (Lucide) names point at it too.
 */
export const plainNames = (icons: Icon[]): Icon[] => icons.map((i) => ({ ...i, name: i.base ?? i.name, aliases: i.legacy ?? i.aliases }));

/** The ticks become what the file holds. Null if it isn't an icon file. */
export function openFile(text: string): Picks | null {
  const read = readSprite(text);
  if (!read) return null;
  return { names: read.icons.map((i) => i.name), kept: Object.fromEntries(read.icons.map((i) => [i.name, i.symbol])), others: read.others };
}

/** The ticked icons that can be drawn: from the opened file first, then from the library. */
export function pickedIcons(p: Picks, icons: Icon[]): SpriteIcon[] {
  return p.names.flatMap((name) => {
    if (Object.hasOwn(p.kept, name)) return [{ name, symbol: p.kept[name] }];
    const icon = findIcon(icons, name);
    return icon ? [symbolFor(name, icon.inner, icon.fill)] : [];
  });
}

export const pickedFile = (p: Picks, icons: Icon[]) => spriteFile(pickedIcons(p, icons), p.others);

/** The lines to paste into your file: with a file opened, only the ones it doesn't have. */
export const newLines = (p: Picks, icons: Icon[]) =>
  pickedIcons(p, icons)
    .filter((i) => !Object.hasOwn(p.kept, i.name))
    .map((i) => i.symbol)
    .join("\n");
