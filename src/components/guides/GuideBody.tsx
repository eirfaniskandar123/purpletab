import { rich as marks } from "@/components/rich-text";
import type { Block, Part, Picture } from "@/guides/articles";
import { PrintLevels, SizePlanner } from "./SizePlanner";

/** Guide text, with a number and its unit, or a width and height, kept on one line. */
export const rich = (t: string) => marks(t.replace(/(\d) (MB|KB|mm)\b/g, "$1\u00a0$2").replace(/(\d) × (?=\d)/g, "$1\u00a0×\u00a0"));
const text = "max-w-prose leading-relaxed";

function Shot({ picture: p }: { picture: Picture }) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = (src: string, cls: string) => <img src={src} width={p.w} height={p.h} alt={p.alt} loading="lazy" className={`h-auto w-full ${cls}`} />;
  return (
    <figure className="mt-2 flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl border border-border">
        {img(p.src, p.dark ? "dark:hidden" : "")}
        {p.dark && img(p.dark, "hidden dark:block")}
      </div>
      {p.cap && <figcaption className="text-sm text-muted-foreground">{p.cap}</figcaption>}
    </figure>
  );
}

function Piece({ block: b }: { block: Block }) {
  if ("p" in b) return <p className={text}>{rich(b.p)}</p>;
  if ("note" in b) return <p className={`${text} rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3`}>{rich(b.note)}</p>;
  if ("list" in b)
    return (
      <ul className={`${text} flex list-disc flex-col gap-2 pl-5`}>
        {b.list.map((t) => (
          <li key={t}>{rich(t)}</li>
        ))}
      </ul>
    );
  if ("table" in b) {
    const { label, head, rows } = b.table;
    return (
      <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 text-sm font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-border align-top">
                <th scope="row" className="px-4 py-2.5 font-medium">
                  {rich(r[0])}
                </th>
                {r.slice(1).map((c, i) => (
                  <td key={i} className="px-4 py-2.5 tabular-nums text-muted-foreground">
                    {rich(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if ("steps" in b)
    return (
      <ol className="flex flex-col gap-7 pt-1">
        {b.steps.map((s, i) => (
          <li key={s.h} className="grid gap-x-4 gap-y-1 sm:grid-cols-[32px_minmax(0,1fr)]">
            <span aria-hidden="true" className="hidden size-8 place-items-center rounded-full bg-accent font-mono text-sm text-accent-foreground sm:grid">
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <h3 className="text-[17px] font-semibold sm:leading-8">
                <span className="sm:hidden">{i + 1}. </span>
                {s.h}
              </h3>
              {s.p.map((t) => (
                <p key={t} className={text}>
                  {rich(t)}
                </p>
              ))}
              {s.picture && <Shot picture={s.picture} />}
            </div>
          </li>
        ))}
      </ol>
    );
  if ("pictures" in b)
    return (
      <div className="flex flex-col gap-3 pt-3">
        <div className={`grid items-start gap-3 sm:gap-4 ${b.pictures.length === 2 ? "sm:grid-cols-2" : "grid-cols-3"}`}>
          {b.pictures.map((p) => (
            <Shot key={p.src} picture={p} />
          ))}
        </div>
        {b.cap && <p className="max-w-prose text-sm text-muted-foreground">{b.cap}</p>}
      </div>
    );
  return b.widget === "planner" ? (
    <>
      <SizePlanner />
      <p className="max-w-prose text-sm text-muted-foreground">Worked out from the test scan, which is mostly text. Full-page photos can take more than twice as much. A level is only suggested if it leaves 5% to spare.</p>
    </>
  ) : (
    <PrintLevels />
  );
}

export function GuideBody({ parts }: { parts: Part[] }) {
  return parts.map((part) => (
    <section key={part.id} aria-labelledby={part.id} className="flex min-w-0 flex-col gap-4">
      <h2 id={part.id} className="scroll-mt-6 text-2xl font-semibold tracking-tight">
        {part.h}
      </h2>
      {part.blocks.map((b, i) => (
        <Piece key={i} block={b} />
      ))}
    </section>
  ));
}
