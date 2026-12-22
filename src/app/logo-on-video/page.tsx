import { LogoOnVideo } from "@/components/tool/media/LogoOnVideo";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("logo-on-video");

export default function Page() {
  return (
    <ToolPage slug="logo-on-video">
      <LogoOnVideo />
    </ToolPage>
  );
}
