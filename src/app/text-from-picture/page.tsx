import { TextFromPicture } from "@/components/tool/ai/TextFromPicture";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("text-from-picture");

export default function Page() {
  return (
    <ToolPage slug="text-from-picture">
      <TextFromPicture />
    </ToolPage>
  );
}
