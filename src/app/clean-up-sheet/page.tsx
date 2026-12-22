import { CleanUpSheet } from "@/components/tool/office/CleanUpSheet";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("clean-up-sheet");

export default function Page() {
  return (
    <ToolPage slug="clean-up-sheet">
      <CleanUpSheet />
    </ToolPage>
  );
}
