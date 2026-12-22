import { JournalFigure } from "@/components/tool/research/JournalFigure";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("journal-figure");

export default function Page() {
  return (
    <ToolPage slug="journal-figure">
      <JournalFigure />
    </ToolPage>
  );
}
