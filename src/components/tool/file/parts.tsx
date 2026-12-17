"use client";

import { Check, Copy } from "lucide-react";
import { useCopy } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";

/** A full-size outline button that copies text, for rows of actions under a result. */
export function CopyOutline({ text, label, disabled }: { text: string | (() => string); label: string; disabled?: boolean }) {
  const { copied, copy } = useCopy();
  return (
    <Button variant="outline" size="lg" disabled={disabled} onClick={() => copy("x", typeof text === "function" ? text() : text)}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? "Copied" : label}
    </Button>
  );
}
