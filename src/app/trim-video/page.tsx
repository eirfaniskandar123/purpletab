import { TrimTool } from "@/components/tool/media/TrimTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("trim-video");

export default function Page() {
  return (
    <ToolPage slug="trim-video">
      <TrimTool />
    </ToolPage>
  );
}
