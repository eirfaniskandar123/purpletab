import { rich } from "@/components/rich-text";
import { CodeBox } from "@/components/ui-library/Code";
import type { ComponentGuidePart } from "@/lib/component-guides";
import { cn } from "@/lib/utils";

const idOf = (h: string) => `guide-${h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;

/** The guide's headings, for "On this page". */
export const guideToc = (parts: ComponentGuidePart[]): [string, string][] => parts.map((p) => [idOf(p.h), p.h]);

/** When to use a component, a worked example and common mistakes. `small` matches the headings on the Utilities pages. */
export function ComponentGuide({ parts, small }: { parts: ComponentGuidePart[]; small?: boolean }) {
  return parts.map(({ h, p, table, list, code, after }) => (
    <section key={h} id={idOf(h)} aria-labelledby={`${idOf(h)}-h`} className={cn("scroll-mt-20", small ? "pt-10" : "pt-16")}>
      <h2 id={`${idOf(h)}-h`} className={cn("mb-3 font-semibold tracking-tight", small ? "text-xl" : "text-2xl")}>
        {h}
      </h2>
      <div className="flex min-w-0 flex-col gap-4 text-muted-foreground">
        {p?.map((t) => (
          <p key={t} className="max-w-[68ch]">
            {rich(t)}
          </p>
        ))}
        {table && (
          <div className="overflow-x-auto">
            <table className={cn("w-full max-w-195 text-left text-[14.5px]", table.head.length > 2 && "min-w-105")}>
              <thead className="text-[13px]">
                <tr className="border-b border-border">
                  {table.head.map((c) => (
                    <th key={c} scope="col" className="py-2.5 pr-4 font-medium">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map(([first, ...rest]) => (
                  <tr key={first} className="border-b border-border align-top">
                    <th scope="row" className="py-3 pr-4 font-normal text-foreground">
                      {rich(first)}
                    </th>
                    {rest.map((c) => (
                      <td key={c} className="py-3 pr-4">
                        {rich(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list && (
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5">
            {list.map((t) => (
              <li key={t}>{rich(t)}</li>
            ))}
          </ul>
        )}
        {code && <CodeBox title={code.title} code={code.code} copyLabel={`Copy the code under ${h}`} />}
        {after && <p className="max-w-[68ch]">{rich(after)}</p>}
      </div>
    </section>
  ));
}
