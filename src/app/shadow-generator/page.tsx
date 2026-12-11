import { ShadowGenerator } from "@/components/tool/design/ShadowGenerator";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("shadow-generator");

export default function Page() {
  return (
    <ToolPage slug="shadow-generator">
      <ShadowGenerator />
    </ToolPage>
  );
}
