import { JsonToTs } from "@/components/tool/data/JsonToTs";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("json-to-typescript");

export default function Page() {
  return (
    <ToolPage slug="json-to-typescript">
      <JsonToTs />
    </ToolPage>
  );
}
