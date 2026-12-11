import { JsonFormatter } from "@/components/tool/text/JsonFormatter";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("json-formatter");

export default function Page() {
  return (
    <ToolPage slug="json-formatter">
      <JsonFormatter />
    </ToolPage>
  );
}
