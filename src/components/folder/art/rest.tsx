import type { ReactNode } from "react";
import { Doc, Sheet } from "./kit";

/** What lies in each folder before a tool is picked: the thing its tools work on. */
export const REST: Record<string, ReactNode> = {
  image: <i className="fp-photo" style={{ inset: 0 }} />,
  pdf: (
    <Sheet>
      <Doc x={32} y={7} w={56} h={76} />
    </Sheet>
  ),
};
