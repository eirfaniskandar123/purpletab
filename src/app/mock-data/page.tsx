import { MockData } from "@/components/tool/data/MockData";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("mock-data");

export default function Page() {
  return (
    <ToolPage slug="mock-data">
      <MockData />
    </ToolPage>
  );
}
