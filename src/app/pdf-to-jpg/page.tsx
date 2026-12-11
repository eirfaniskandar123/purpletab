import { PdfToImage } from "@/components/tool/pdf/PdfToImage";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("pdf-to-jpg");

export default function Page() {
  return (
    <ToolPage slug="pdf-to-jpg">
      <PdfToImage />
    </ToolPage>
  );
}
