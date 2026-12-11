import { CompressPdf } from "@/components/tool/pdf/CompressPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("compress-pdf");

export default function Page() {
  return (
    <ToolPage slug="compress-pdf">
      <CompressPdf />
    </ToolPage>
  );
}
