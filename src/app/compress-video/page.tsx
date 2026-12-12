import { CompressVideo } from "@/components/tool/media/CompressVideo";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("compress-video");

export default function Page() {
  return (
    <ToolPage slug="compress-video">
      <CompressVideo />
    </ToolPage>
  );
}
