/** Sizes of the ten-page test scan, in bytes, before and after each level of Compress PDF (measured on 23 December 2026). */
export type Level = "light" | "balanced" | "smallest";
const ORIGINAL = 12609536;
export const LEVELS: { id: Level; name: string; bytes: number; look: string }[] = [
  { id: "light", name: "Light", bytes: 5131317, look: "On Light, it is hard to tell the two apart." },
  { id: "balanced", name: "Balanced", bytes: 1561845, look: "On Balanced, the paper looks smoother and the letters are still easy to read." },
  { id: "smallest", name: "Smallest", bytes: 643223, look: "On Smallest, the small print turns soft and grey, with smudges around the letters. You can still read it, but a stricter office may not accept it." },
];
export const LIMITS = [1, 2, 5, 10, 25];
const MB = 1048576;

export const size = (n: number) => (n / MB < 0.95 ? `${Math.max(1, Math.round(n / 1024 / 10)) * 10} KB` : `${(n / MB).toFixed(1)} MB`);

/** What to do with so many pages like the test scan. A level is only suggested when it leaves 5% to spare. */
export function plan(limit: number, pages: number) {
  const most = limit * MB;
  const per = (bytes: number) => (bytes / 10) * pages;
  const fits = (n: number) => n <= most * 0.95;
  const all = [{ id: "original" as const, name: "Original", bytes: ORIGINAL }, ...LEVELS].map((l) => ({ id: l.id, name: l.name, bytes: per(l.bytes) }));
  const best = all.find((l) => fits(l.bytes));
  const scale = Math.max(all[0].bytes, most) * 1.02;
  const said = pages === 1 ? "One page" : `${pages} pages`;
  const room = Math.floor((most * 0.95) / (LEVELS[2].bytes / 10));
  const [title, line] = !best
    ? ["Split it, or take pages out.", `Even Smallest would come to about ${size(all[3].bytes)}. Up to ${room} pages fit under ${limit} MB.`]
    : best.id === "original"
      ? ["It should fit as it is.", `${said} like this ${pages === 1 ? "comes" : "come"} to about ${size(best.bytes)}, so you may not need to compress.`]
      : [`Use ${best.name}.`, `${said} should come to about ${size(best.bytes)}.`];
  return {
    title,
    line,
    pick: best?.id,
    at: (most / scale) * 100,
    rows: all.map((l) => ({ ...l, width: Math.max(0.6, (l.bytes / scale) * 100), word: fits(l.bytes) ? "fits" : l.bytes <= most ? "too close" : "too big" })),
  };
}
