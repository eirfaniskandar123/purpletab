import { BatchRename } from "@/components/tool/file/BatchRename";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("batch-rename");

export default function Page() {
  return (
    <ToolPage slug="batch-rename">
      <BatchRename />
    </ToolPage>
  );
}
