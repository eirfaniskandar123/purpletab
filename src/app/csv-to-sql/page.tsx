import { CsvToSql } from "@/components/tool/data/CsvToSql";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("csv-to-sql");

export default function Page() {
  return (
    <ToolPage slug="csv-to-sql">
      <CsvToSql />
    </ToolPage>
  );
}
