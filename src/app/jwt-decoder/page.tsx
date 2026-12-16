import { JwtDecoder } from "@/components/tool/text/JwtDecoder";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("jwt-decoder");

export default function Page() {
  return (
    <ToolPage slug="jwt-decoder">
      <JwtDecoder />
    </ToolPage>
  );
}
