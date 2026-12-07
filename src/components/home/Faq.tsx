"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";

export const HOME_FAQ = [
  ["Do my images get uploaded?", "No. Every tool runs in your browser, so your files stay on your device."],
  ["Is it free?", "Yes. There is no account, no watermark and no limit on how often you use it."],
  ["Does it work offline?", "Yes. Install PurpleTab as an app and the tools keep working without a connection."],
  ["Will the design kit change my existing pages?", "No. It only adds --ui-* variables and ui- classes, so your old pages stay as they are until you move them over."],
  ["Do I need Laravel to use the components?", "No. Each component comes as a Blade component and as plain HTML for Bootstrap."],
] as const;

/** Questions that open and close. The first one starts open. */
export function Faq() {
  const [open, setOpen] = useState(0);
  const id = useId();
  return (
    <div>
      {HOME_FAQ.map(([q, a], i) => (
        <div key={q} className="acc" data-open={open === i}>
          <h3>
            <button type="button" aria-expanded={open === i} aria-controls={`${id}-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
              {q}
              <Plus className="i" aria-hidden="true" />
            </button>
          </h3>
          <div className="body" id={`${id}-${i}`} role="region" aria-label={q} inert={open !== i}>
            <div>
              <p>{a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
