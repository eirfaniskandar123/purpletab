import { RedactPdf } from "@/components/tool/pdf/RedactPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("redact-pdf");

export default function Page() {
  return (
    <ToolPage slug="redact-pdf">
      <RedactPdf />
    </ToolPage>
  );
}
