import { TextCompare } from "@/components/tool/text/TextCompare";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("text-compare");

export default function Page() {
  return (
    <ToolPage slug="text-compare">
      <TextCompare />
    </ToolPage>
  );
}
