import { CombineExcel } from "@/components/tool/office/CombineExcel";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("combine-excel");

export default function Page() {
  return (
    <ToolPage slug="combine-excel">
      <CombineExcel />
    </ToolPage>
  );
}
