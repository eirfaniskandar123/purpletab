import { FlowchartMaker } from "@/components/tool/docs/FlowchartMaker";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("flowchart-maker");

export default function Page() {
  return (
    <ToolPage slug="flowchart-maker">
      <FlowchartMaker />
    </ToolPage>
  );
}
