import { TypeScale } from "@/components/tool/design/TypeScale";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("type-scale");

export default function Page() {
  return (
    <ToolPage slug="type-scale">
      <TypeScale />
    </ToolPage>
  );
}
