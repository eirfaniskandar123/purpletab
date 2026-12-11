import { JsonStudio } from "@/components/tool/data/JsonStudio";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("json-studio");

export default function Page() {
  return (
    <ToolPage slug="json-studio">
      <JsonStudio />
    </ToolPage>
  );
}
