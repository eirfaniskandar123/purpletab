import { RegexTester } from "@/components/tool/text/RegexTester";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("regex-tester");

export default function Page() {
  return (
    <ToolPage slug="regex-tester">
      <RegexTester />
    </ToolPage>
  );
}
