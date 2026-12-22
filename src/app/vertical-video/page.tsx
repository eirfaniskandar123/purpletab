import { VerticalVideo } from "@/components/tool/media/VerticalVideo";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("vertical-video");

export default function Page() {
  return (
    <ToolPage slug="vertical-video">
      <VerticalVideo />
    </ToolPage>
  );
}
