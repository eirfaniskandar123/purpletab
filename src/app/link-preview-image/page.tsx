import { LinkPreview } from "@/components/tool/design/LinkPreview";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("link-preview-image");

export default function Page() {
  return (
    <ToolPage slug="link-preview-image">
      <LinkPreview />
    </ToolPage>
  );
}
