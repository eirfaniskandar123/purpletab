import { LinkCleaner } from "@/components/tool/creator/LinkCleaner";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("link-cleaner");

export default function Page() {
  return (
    <ToolPage slug="link-cleaner">
      <LinkCleaner />
    </ToolPage>
  );
}
