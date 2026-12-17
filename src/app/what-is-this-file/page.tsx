import { FileType } from "@/components/tool/file/FileType";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("what-is-this-file");

export default function Page() {
  return (
    <ToolPage slug="what-is-this-file">
      <FileType />
    </ToolPage>
  );
}
