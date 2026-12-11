import { MergePdf } from "@/components/tool/pdf/MergePdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("merge-pdf");

export default function Page() {
  return (
    <ToolPage slug="merge-pdf">
      <MergePdf />
    </ToolPage>
  );
}
