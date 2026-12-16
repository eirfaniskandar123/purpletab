import { PdfToText } from "@/components/tool/pdf/PdfToText";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("pdf-to-text");

export default function Page() {
  return (
    <ToolPage slug="pdf-to-text">
      <PdfToText />
    </ToolPage>
  );
}
