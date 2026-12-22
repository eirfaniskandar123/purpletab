import { CompareSheets } from "@/components/tool/office/CompareSheets";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("compare-sheets");

export default function Page() {
  return (
    <ToolPage slug="compare-sheets">
      <CompareSheets />
    </ToolPage>
  );
}
