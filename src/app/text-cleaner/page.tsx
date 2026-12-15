import { TextCleaner } from "@/components/tool/text/TextCleaner";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("text-cleaner");

export default function Page() {
  return (
    <ToolPage slug="text-cleaner">
      <TextCleaner />
    </ToolPage>
  );
}
