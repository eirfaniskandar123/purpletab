import { ThumbnailMaker } from "@/components/tool/creator/ThumbnailMaker";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("thumbnail-maker");

export default function Page() {
  return (
    <ToolPage slug="thumbnail-maker">
      <ThumbnailMaker />
    </ToolPage>
  );
}
