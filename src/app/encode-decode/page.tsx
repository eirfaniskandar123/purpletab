import { EncodeDecode } from "@/components/tool/text/EncodeDecode";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("encode-decode");

export default function Page() {
  return (
    <ToolPage slug="encode-decode">
      <EncodeDecode />
    </ToolPage>
  );
}
