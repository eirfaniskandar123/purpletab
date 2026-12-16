import { SafeZones } from "@/components/tool/creator/SafeZones";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("safe-zones");

export default function Page() {
  return (
    <ToolPage slug="safe-zones">
      <SafeZones />
    </ToolPage>
  );
}
