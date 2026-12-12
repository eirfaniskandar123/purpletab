import { LOGO_L, LOGO_TAB } from "@/lib/logo";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The LocalTab mark: a letter L in the text colour, with an orange tab in its corner. */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={cn("shrink-0", className)}>
      <path d={LOGO_L.d} fill="none" stroke="currentColor" strokeWidth={LOGO_L.width} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={LOGO_TAB.x} y={LOGO_TAB.y} width={LOGO_TAB.size} height={LOGO_TAB.size} rx={LOGO_TAB.radius} className="fill-cta" />
    </svg>
  );
}

/** The mark and the name. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-xl font-semibold tracking-[-0.03em]", className)}>
      <LogoMark />
      {SITE_NAME}
    </span>
  );
}
