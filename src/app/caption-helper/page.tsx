import { CaptionHelper } from "@/components/tool/creator/CaptionHelper";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("caption-helper");

export default function Page() {
  return (
    <ToolPage slug="caption-helper">
      <CaptionHelper />
    </ToolPage>
  );
}
