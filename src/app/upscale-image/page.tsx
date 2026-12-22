import { UpscaleImage } from "@/components/tool/ai/UpscaleImage";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("upscale-image");

export default function Page() {
  return (
    <ToolPage slug="upscale-image">
      <UpscaleImage />
    </ToolPage>
  );
}
