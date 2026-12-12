import { VideoToGif } from "@/components/tool/media/VideoToGif";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("video-to-gif");

export default function Page() {
  return (
    <ToolPage slug="video-to-gif">
      <VideoToGif />
    </ToolPage>
  );
}
