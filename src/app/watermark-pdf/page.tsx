import { WatermarkPdf } from "@/components/tool/pdf/WatermarkPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("watermark-pdf");

export default function Page() {
  return (
    <ToolPage slug="watermark-pdf">
      <WatermarkPdf />
    </ToolPage>
  );
}
