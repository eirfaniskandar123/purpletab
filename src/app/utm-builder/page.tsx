import { UtmBuilder } from "@/components/tool/creator/UtmBuilder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("utm-builder");

export default function Page() {
  return (
    <ToolPage slug="utm-builder">
      <UtmBuilder />
    </ToolPage>
  );
}
