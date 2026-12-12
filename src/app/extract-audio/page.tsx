import { AudioTool } from "@/components/tool/media/AudioTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("extract-audio");

export default function Page() {
  return (
    <ToolPage slug="extract-audio">
      <AudioTool mode="extract" />
    </ToolPage>
  );
}
