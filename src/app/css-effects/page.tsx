import { CssEffects } from "@/components/tool/design/CssEffects";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("css-effects");

export default function Page() {
  return (
    <ToolPage slug="css-effects">
      <CssEffects />
    </ToolPage>
  );
}
