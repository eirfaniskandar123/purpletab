import { GifMakerTool } from "@/components/tool/GifMakerTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("gif-maker");

export default function Page() {
  return (
    <ToolPage slug="gif-maker">
      <GifMakerTool />
    </ToolPage>
  );
}
