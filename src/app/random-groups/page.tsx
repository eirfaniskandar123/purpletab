import { RandomGroups } from "@/components/tool/research/RandomGroups";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("random-groups");

export default function Page() {
  return (
    <ToolPage slug="random-groups">
      <RandomGroups />
    </ToolPage>
  );
}
