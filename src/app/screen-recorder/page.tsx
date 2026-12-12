import { Recorder } from "@/components/tool/media/Recorder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("screen-recorder");

export default function Page() {
  return (
    <ToolPage slug="screen-recorder">
      <Recorder />
    </ToolPage>
  );
}
