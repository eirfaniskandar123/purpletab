import { ZipTool } from "@/components/tool/file/ZipTool";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("zip-files");

export default function Page() {
  return (
    <ToolPage slug="zip-files">
      <ZipTool />
    </ToolPage>
  );
}
