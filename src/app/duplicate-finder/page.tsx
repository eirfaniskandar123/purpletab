import { DuplicateFinder } from "@/components/tool/file/DuplicateFinder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("duplicate-finder");

export default function Page() {
  return (
    <ToolPage slug="duplicate-finder">
      <DuplicateFinder />
    </ToolPage>
  );
}
