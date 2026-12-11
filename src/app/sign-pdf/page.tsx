import { SignPdf } from "@/components/tool/pdf/SignPdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("sign-pdf");

export default function Page() {
  return (
    <ToolPage slug="sign-pdf">
      <SignPdf />
    </ToolPage>
  );
}
