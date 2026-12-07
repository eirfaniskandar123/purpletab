/**
 * Hairline drawings for the home page: small inline SVG with a one pixel line at every size, so there are
 * no image files to load. They are drawn on a 64 by 64 grid. HomeMotion draws them in when they scroll into view.
 */
const ART = {
  compress:
    '<rect x="10" y="14" width="44" height="36" rx="3"/><circle cx="23" cy="26" r="3.5"/><path d="M10 42l13-11 9 8 7-6 15 12"/><path d="M4 11V4h7M60 53v7h-7"/><path d="M4 4l9 9M60 60l-9-9" class="dim"/>',
  convert:
    '<rect x="6" y="14" width="32" height="26" rx="3"/><path d="M6 34l10-9 6 5 6-5 10 9"/><rect x="26" y="30" width="32" height="26" rx="3" class="dim"/><path d="M44 8h12m0 0-4-4m4 4-4 4"/>',
  edit: '<circle cx="18" cy="46" r="6"/><circle cx="18" cy="18" r="6"/><path d="M23 22l32 24M23 42L55 18"/><path d="M52 6l1.6 4.4L58 12l-4.4 1.6L52 18l-1.6-4.4L46 12l4.4-1.6z" class="dim"/>',
  create: '<rect x="8" y="8" width="48" height="48" rx="4"/><path d="M8 24h48M24 8v48" class="dim"/><path d="M34 48l16-16 6 6-16 16-8 2z"/>',
  drop: '<path d="M10 44v9a3 3 0 0 0 3 3h38a3 3 0 0 0 3-3v-9"/><path d="M10 44h13l3 5h12l3-5h13" class="dim"/><g class="fall"><rect x="20" y="8" width="24" height="20" rx="2.5"/><circle cx="28" cy="15" r="2.2"/><path d="M20 24l7-6 5 4 4-3 8 6"/></g>',
} as const;

export type HairlineName = keyof typeof ART;

/** One drawing. The markup is a fixed string from this file and never comes from a visitor. */
export function Hairline({ name, size = 48 }: { name: HairlineName; size?: number }) {
  return (
    <svg
      className="hl"
      style={{ "--s": `${size}px`, "--sw": (64 / size).toFixed(3) } as React.CSSProperties}
      viewBox="0 0 64 64"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ART[name] }}
    />
  );
}
