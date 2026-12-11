import { EncryptFile } from "@/components/tool/file/EncryptFile";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("encrypt-file");

export default function Page() {
  return (
    <ToolPage slug="encrypt-file">
      <EncryptFile />
    </ToolPage>
  );
}
