import { WhatsappLink } from "@/components/tool/creator/WhatsappLink";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("whatsapp-link");

export default function Page() {
  return (
    <ToolPage slug="whatsapp-link">
      <WhatsappLink />
    </ToolPage>
  );
}
