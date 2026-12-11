import { CaseConverter } from "@/components/tool/text/CaseConverter";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("case-converter");

export default function Page() {
  return (
    <ToolPage slug="case-converter">
      <CaseConverter />
    </ToolPage>
  );
}
