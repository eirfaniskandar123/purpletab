import { CropPdf } from "@/components/tool/pdf/CropPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("crop-pdf");

export default function Page() {
  return (
    <ToolPage slug="crop-pdf">
      <CropPdf />
    </ToolPage>
  );
}
