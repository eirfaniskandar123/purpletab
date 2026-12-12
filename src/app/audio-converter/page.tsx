import { AudioTool } from "@/components/tool/media/AudioTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("audio-converter");

export default function Page() {
  return (
    <ToolPage slug="audio-converter">
      <AudioTool mode="convert" />
    </ToolPage>
  );
}
