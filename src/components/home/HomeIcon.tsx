import { ICON_DATA } from "@/lib/ui-theme/icon-data";

/** A Lucide icon from the bundled set. The markup is generated at build time from Lucide, never from visitor input. */
export function HomeIcon({ name }: { name: string }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON_DATA[name] ?? "" }} />
  );
}
