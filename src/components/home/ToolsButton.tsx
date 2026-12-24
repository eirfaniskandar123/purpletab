import Link from "next/link";

/** The button to all tools. Pointed at, its orange square fills the button, and the folder in it opens with papers. */
export function ToolsButton() {
  return (
    <Link href="/tools" className="tools-button">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path className="tb-back" d="M4 9.5A2.5 2.5 0 0 1 6.5 7h5.2c.7 0 1.3.3 1.8.8L15 9.5h10.5A2.5 2.5 0 0 1 28 12v12H4z" />
        <rect className="tb-paper" x="7" y="11" width="9" height="12" rx="1" />
        <rect className="tb-paper" x="11.5" y="11" width="9" height="12" rx="1" />
        <rect className="tb-paper" x="16" y="11" width="9" height="12" rx="1" />
        <path className="tb-front" d="M4 14.5A1.5 1.5 0 0 1 5.5 13h21a1.5 1.5 0 0 1 1.5 1.5v9a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 4 23.5z" />
      </svg>
      <span>See all tools</span>
    </Link>
  );
}
