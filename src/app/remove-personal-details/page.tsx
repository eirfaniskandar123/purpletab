import { RemovePersonalDetails } from "@/components/tool/research/RemovePersonalDetails";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("remove-personal-details");

export default function Page() {
  return (
    <ToolPage slug="remove-personal-details">
      <RemovePersonalDetails />
    </ToolPage>
  );
}
