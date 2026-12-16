import { Statistics } from "@/components/tool/research/Statistics";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("statistics-calculator");

export default function Page() {
  return (
    <ToolPage slug="statistics-calculator">
      <Statistics />
    </ToolPage>
  );
}
