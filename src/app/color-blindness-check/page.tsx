import { ColorBlindness } from "@/components/tool/design/ColorBlindness";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("color-blindness-check");

export default function Page() {
  return (
    <ToolPage slug="color-blindness-check">
      <ColorBlindness />
    </ToolPage>
  );
}
