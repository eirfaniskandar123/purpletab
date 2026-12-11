import { FileHash } from "@/components/tool/file/FileHash";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("file-hash");

export default function Page() {
  return (
    <ToolPage slug="file-hash">
      <FileHash />
    </ToolPage>
  );
}
