import { PasswordGenerator } from "@/components/tool/text/PasswordGenerator";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("password-generator");

export default function Page() {
  return (
    <ToolPage slug="password-generator">
      <PasswordGenerator />
    </ToolPage>
  );
}
