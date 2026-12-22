import { VideoSpeed } from "@/components/tool/media/VideoSpeed";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("video-speed");

export default function Page() {
  return (
    <ToolPage slug="video-speed">
      <VideoSpeed />
    </ToolPage>
  );
}
