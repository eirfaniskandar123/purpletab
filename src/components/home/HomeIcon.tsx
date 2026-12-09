import { ICON_DATA } from "@/lib/ui-theme/icon-data";

/** A Phosphor icon from the bundled set. The markup is generated at build time from Phosphor, never from visitor input. */
export function HomeIcon({ name }: { name: string }) {
  return (
    <svg className="i ph" viewBox="0 0 256 256" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON_DATA[name] ?? "" }} />
  );
}
