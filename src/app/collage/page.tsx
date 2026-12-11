import { CollageTool } from "@/components/tool/CollageTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("collage");

export default function Page() {
  return (
    <ToolPage slug="collage">
      <CollageTool />
    </ToolPage>
  );
}
