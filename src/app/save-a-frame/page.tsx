import { SaveFrame } from "@/components/tool/media/SaveFrame";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("save-a-frame");

export default function Page() {
  return (
    <ToolPage slug="save-a-frame">
      <SaveFrame />
    </ToolPage>
  );
}
