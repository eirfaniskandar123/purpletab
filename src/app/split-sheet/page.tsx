import { SplitSheet } from "@/components/tool/office/SplitSheet";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("split-sheet");

export default function Page() {
  return (
    <ToolPage slug="split-sheet">
      <SplitSheet />
    </ToolPage>
  );
}
