import { Patterns } from "@/components/tool/design/Patterns";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("pattern-generator");

export default function Page() {
  return (
    <ToolPage slug="pattern-generator">
      <Patterns />
    </ToolPage>
  );
}
