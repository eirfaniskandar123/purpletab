import { FancyText } from "@/components/tool/creator/FancyText";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("fancy-text");

export default function Page() {
  return (
    <ToolPage slug="fancy-text">
      <FancyText />
    </ToolPage>
  );
}
