import { CsvToJson } from "@/components/tool/data/CsvToJson";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("csv-to-json");

export default function Page() {
  return (
    <ToolPage slug="csv-to-json">
      <CsvToJson />
    </ToolPage>
  );
}
