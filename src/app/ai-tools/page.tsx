import type { Metadata } from "next";
import { FolderPage } from "@/components/folder/FolderPage";
import { GuideParts } from "@/components/tool/ToolGuide";
import { AI_GUIDE } from "@/tools/guides";
import { AI_HREF } from "@/tools/ai-tools";

export const metadata: Metadata = {
  title: "AI tools: free, in your browser, no upload",
  description: "Read text from pictures, enlarge photos, clean up voice recordings and remove backgrounds with AI that runs in your browser. Free, and nothing is uploaded.",
  alternates: { canonical: AI_HREF },
};

const EXPECT = [
  ["The first visit takes longer", "Each tool loads its AI once, between 7 and 16 MB. After that it’s kept in your browser."],
  ["Your device does the work", "A newer computer is quicker than an older phone. You can cancel at any time."],
  ["AI makes mistakes", "Look over the result before you use it, above all names, numbers and faces."],
];

export default function Page() {
  return (
    <FolderPage id="ai">
      <section className="fp-sec">
        <h2>What to expect</h2>
        <ul className="fp-which fp-expect">
          {EXPECT.map(([t, d]) => (
            <li key={t}>
              <b>{t}</b>
              <span>{d}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="fp-help">
        <GuideParts parts={AI_GUIDE} />
      </div>
    </FolderPage>
  );
}
