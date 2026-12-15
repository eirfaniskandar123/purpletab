import { SampleSize } from "@/components/tool/research/SampleSize";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("sample-size-calculator");

export default function Page() {
  return (
    <ToolPage slug="sample-size-calculator">
      <SampleSize />
    </ToolPage>
  );
}
