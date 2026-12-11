import { PageNumbers } from "@/components/tool/pdf/PageNumbers";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("add-page-numbers");

export default function Page() {
  return (
    <ToolPage slug="add-page-numbers">
      <PageNumbers />
    </ToolPage>
  );
}
