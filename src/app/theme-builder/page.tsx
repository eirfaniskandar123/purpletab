import { ThemeBuilder } from "@/components/theme-builder/ThemeBuilder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("theme-builder");

export default function Page() {
  return (
    <ToolPage slug="theme-builder" wide compact>
      <ThemeBuilder />
    </ToolPage>
  );
}
