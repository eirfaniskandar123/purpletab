import { ExcelToPdf } from "@/components/tool/pdf/ExcelToPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("excel-to-pdf");

export default function Page() {
  return (
    <ToolPage slug="excel-to-pdf">
      <ExcelToPdf />
    </ToolPage>
  );
}
