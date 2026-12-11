import { ProtectPdf } from "@/components/tool/pdf/ProtectPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("protect-pdf");

export default function Page() {
  return (
    <ToolPage slug="protect-pdf">
      <ProtectPdf />
    </ToolPage>
  );
}
