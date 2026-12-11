import { TextOnImageTool } from "@/components/tool/TextOnImageTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("text-on-image");

export default function Page() {
  return (
    <ToolPage slug="text-on-image">
      <TextOnImageTool />
    </ToolPage>
  );
}
