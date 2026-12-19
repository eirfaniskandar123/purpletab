import { MarkdownEditor } from "@/components/tool/text/MarkdownEditor";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("markdown-editor");

export default function Page() {
  return (
    <ToolPage slug="markdown-editor">
      <MarkdownEditor />
    </ToolPage>
  );
}
