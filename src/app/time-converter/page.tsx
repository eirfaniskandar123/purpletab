import { TimeConverter } from "@/components/tool/text/TimeConverter";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("time-converter");

export default function Page() {
  return (
    <ToolPage slug="time-converter">
      <TimeConverter />
    </ToolPage>
  );
}
