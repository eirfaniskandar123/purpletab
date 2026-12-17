import { AnnotateScreenshot } from "@/components/tool/docs/AnnotateScreenshot";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("annotate-screenshot");

export default function Page() {
  return (
    <ToolPage slug="annotate-screenshot">
      <AnnotateScreenshot />
    </ToolPage>
  );
}
