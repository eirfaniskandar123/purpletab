import { PdfToExcel } from "@/components/tool/office/PdfToExcel";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("pdf-to-excel");

export default function Page() {
  return (
    <ToolPage slug="pdf-to-excel">
      <PdfToExcel />
    </ToolPage>
  );
}
