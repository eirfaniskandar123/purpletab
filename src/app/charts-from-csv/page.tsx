import { ChartsFromCsv } from "@/components/tool/data/ChartsFromCsv";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("charts-from-csv");

export default function Page() {
  return (
    <ToolPage slug="charts-from-csv">
      <ChartsFromCsv />
    </ToolPage>
  );
}
