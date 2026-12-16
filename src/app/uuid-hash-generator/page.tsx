import { UuidHash } from "@/components/tool/text/UuidHash";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("uuid-hash-generator");

export default function Page() {
  return (
    <ToolPage slug="uuid-hash-generator">
      <UuidHash />
    </ToolPage>
  );
}
