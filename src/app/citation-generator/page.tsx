import { CitationGenerator } from "@/components/tool/research/CitationGenerator";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("citation-generator");

export default function Page() {
  return (
    <ToolPage slug="citation-generator">
      <CitationGenerator />
    </ToolPage>
  );
}
