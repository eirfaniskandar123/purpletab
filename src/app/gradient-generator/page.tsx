import { GradientGenerator } from "@/components/tool/design/GradientGenerator";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("gradient-generator");

export default function Page() {
  return (
    <ToolPage slug="gradient-generator">
      <GradientGenerator />
    </ToolPage>
  );
}
