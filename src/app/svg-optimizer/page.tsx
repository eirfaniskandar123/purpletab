import { SvgOptimizer } from "@/components/tool/design/SvgOptimizer";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("svg-optimizer");

export default function Page() {
  return (
    <ToolPage slug="svg-optimizer">
      <SvgOptimizer />
    </ToolPage>
  );
}
