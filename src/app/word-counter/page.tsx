import { WordCounter } from "@/components/tool/text/WordCounter";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("word-counter");

export default function Page() {
  return (
    <ToolPage slug="word-counter">
      <WordCounter />
    </ToolPage>
  );
}
