import { OrganisePdf } from "@/components/tool/pdf/OrganisePdf";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("organize-pdf");

export default function Page() {
  return (
    <ToolPage slug="organize-pdf">
      <OrganisePdf />
    </ToolPage>
  );
}
