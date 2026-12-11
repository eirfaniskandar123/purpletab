import { CsvStudio } from "@/components/tool/data/CsvStudio";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("csv-studio");

export default function Page() {
  return (
    <ToolPage slug="csv-studio">
      <CsvStudio />
    </ToolPage>
  );
}
