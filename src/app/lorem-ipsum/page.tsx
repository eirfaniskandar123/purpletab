import { LoremIpsum } from "@/components/tool/text/LoremIpsum";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("lorem-ipsum");

export default function Page() {
  return (
    <ToolPage slug="lorem-ipsum">
      <LoremIpsum />
    </ToolPage>
  );
}
