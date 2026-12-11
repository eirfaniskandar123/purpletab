import { QrGenerator } from "@/components/tool/text/QrGenerator";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("qr-code-generator");

export default function Page() {
  return (
    <ToolPage slug="qr-code-generator">
      <QrGenerator />
    </ToolPage>
  );
}
