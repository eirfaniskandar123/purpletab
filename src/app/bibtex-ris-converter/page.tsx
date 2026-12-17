import { BibConverter } from "@/components/tool/research/BibConverter";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("bibtex-ris-converter");

export default function Page() {
  return (
    <ToolPage slug="bibtex-ris-converter">
      <BibConverter />
    </ToolPage>
  );
}
