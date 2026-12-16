import { LinkExtractor } from "@/components/tool/creator/LinkExtractor";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("link-extractor");

export default function Page() {
  return (
    <ToolPage slug="link-extractor">
      <LinkExtractor />
    </ToolPage>
  );
}
