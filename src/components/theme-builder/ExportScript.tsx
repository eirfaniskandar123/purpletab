"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { CodeBox } from "@/components/ui-library/Code";
import { CodeLine } from "@/components/ui-library/ScriptSetup";
import { downloadBlob } from "@/lib/image/process";
import { jsLine, jsName, sizeLabel } from "@/lib/ui-theme/export-files";
import { SCRIPT_MODULE_LABEL, type ScriptModuleId } from "@/lib/ui-theme/parts";

/**
 * ui.js for the file in the Export step: only the modules the components you kept use, readable or
 * minified. The script is built here, in the browser, from its parts (loaded when this opens).
 */
export function ExportScript({ modules, minified }: { modules: ScriptModuleId[]; minified: boolean }) {
  const key = modules.join(",");
  const [built, setBuilt] = useState<{ key: string; js: string; tag: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void import("@/lib/ui-theme/ui-script-parts").then((m) => {
      if (!alive) return;
      const js = m.buildScript(key ? (key.split(",") as ScriptModuleId[]) : [], minified);
      setBuilt({ key: `${key}|${minified}`, js, tag: m.asScriptTag(js) });
    });
    return () => {
      alive = false;
    };
  }, [key, minified]);

  const name = jsName(minified);
  const ready = built && built.key === `${key}|${minified}` ? built : null;
  const has = ["select menus", "colour fields", ...modules.map((m) => SCRIPT_MODULE_LABEL[m])];
  return (
    <div className="flex flex-col gap-2 text-sm">
      <CodeLine code={jsLine(minified)} label={`Copy the ${name} line`} />
      {ready ? (
        <>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([ready.js], { type: "text/javascript" }), name)}
            className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium hover:border-primary/60"
          >
            <Download className="size-4" aria-hidden="true" /> Download {name} <span className="font-normal text-muted-foreground">· {sizeLabel(ready.js.length)}</span>
          </button>
          <p className="text-[13px] text-muted-foreground">
            It has {has.join(", ")}. Save it in <code className="font-mono text-foreground">public/js</code>. For content added later (Livewire, fetch), call <code className="font-mono text-foreground">uiEnhance(element)</code>.
          </p>
          <details className="rounded-lg border border-border bg-card">
            <summary className="cursor-pointer select-none px-3 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">Or paste the script into the page instead</summary>
            <div className="border-t border-border p-3">
              <p className="mb-2 text-[13px] text-muted-foreground">
                Paste it once, before <code className="font-mono text-foreground">&lt;/body&gt;</code>. Loading it twice is fine.
              </p>
              <CodeBox title="Once per page, before </body>" code={ready.tag} copyLabel="Copy the script" maxHeight={240} />
            </div>
          </details>
        </>
      ) : (
        <p className="text-[13px] text-muted-foreground">Getting the script ready…</p>
      )}
    </div>
  );
}
