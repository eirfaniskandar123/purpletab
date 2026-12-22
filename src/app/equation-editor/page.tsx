import { EquationEditor } from "@/components/tool/research/EquationEditor";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("equation-editor");

export default function Page() {
  return (
    <ToolPage slug="equation-editor">
      <EquationEditor />
    </ToolPage>
  );
}
