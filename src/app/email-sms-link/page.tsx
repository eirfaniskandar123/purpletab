import { EmailSmsLink } from "@/components/tool/creator/EmailSmsLink";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("email-sms-link");

export default function Page() {
  return (
    <ToolPage slug="email-sms-link">
      <EmailSmsLink />
    </ToolPage>
  );
}
