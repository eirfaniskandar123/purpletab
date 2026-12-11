import { SplitPdf } from "@/components/tool/pdf/SplitPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("split-pdf");

export default function Page() {
  return (
    <ToolPage slug="split-pdf">
      <SplitPdf />
    </ToolPage>
  );
}
