import { DocsBuilder } from "@/components/tool/docs/DocsBuilder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("docs-builder");

export default function Page() {
  return (
    <ToolPage slug="docs-builder">
      <DocsBuilder />
    </ToolPage>
  );
}
