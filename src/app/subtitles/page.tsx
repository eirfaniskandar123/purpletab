import { Subtitles } from "@/components/tool/media/Subtitles";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("subtitles");

export default function Page() {
  return (
    <ToolPage slug="subtitles">
      <Subtitles />
    </ToolPage>
  );
}
