import { ImageCompare } from "@/components/tool/design/ImageCompare";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("image-compare");

export default function Page() {
  return (
    <ToolPage slug="image-compare">
      <ImageCompare />
    </ToolPage>
  );
}
