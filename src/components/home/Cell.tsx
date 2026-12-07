import { ArrowRight } from "lucide-react";
import Link from "next/link";

/**
 * One named cell in a ruled grid: a name, a line of text and a small picture at the bottom that lifts on hover.
 * With `href` the whole cell is a link. Without it the cell is plain (used for the numbers).
 */
export function Cell({ href, name, text, children, minHeight }: { href?: string; name: React.ReactNode; text: React.ReactNode; children: React.ReactNode; minHeight?: number }) {
  const body = (
    <>
      <div className="nm">
        {name}
        {href && <ArrowRight className="i arrow" aria-hidden="true" />}
      </div>
      <div className="ct">{text}</div>
      <div className="poster">{children}</div>
    </>
  );
  const style = minHeight ? { minHeight } : undefined;
  return href ? (
    <Link href={href} className="cell" style={style}>
      {body}
    </Link>
  ) : (
    <div className="cell" style={style}>
      {body}
    </div>
  );
}
