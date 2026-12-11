import { MockupTool } from "@/components/tool/MockupTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("screenshot-mockups");

export default function Page() {
  return (
    <ToolPage slug="screenshot-mockups">
      <MockupTool />
    </ToolPage>
  );
}
