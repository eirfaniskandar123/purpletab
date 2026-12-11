import { SplitterTool } from "@/components/tool/SplitterTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("image-splitter");

export default function Page() {
  return (
    <ToolPage slug="image-splitter">
      <SplitterTool />
    </ToolPage>
  );
}
