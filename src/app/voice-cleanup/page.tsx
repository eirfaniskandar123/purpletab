import { VoiceCleanup } from "@/components/tool/ai/VoiceCleanup";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("voice-cleanup");

export default function Page() {
  return (
    <ToolPage slug="voice-cleanup">
      <VoiceCleanup />
    </ToolPage>
  );
}
