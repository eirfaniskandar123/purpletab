import { ContrastChecker } from "@/components/tool/design/ContrastChecker";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("contrast-checker");

export default function Page() {
  return (
    <ToolPage slug="contrast-checker">
      <ContrastChecker />
    </ToolPage>
  );
}
