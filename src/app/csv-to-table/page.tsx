import { CsvToTable } from "@/components/tool/data/CsvToTable";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("csv-to-table");

export default function Page() {
  return (
    <ToolPage slug="csv-to-table">
      <CsvToTable />
    </ToolPage>
  );
}
