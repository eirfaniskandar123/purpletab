import type { Metadata } from "next";
import { FlowchartMaker } from "@/components/tool/docs/FlowchartMaker";
import { DESIGNS, type Design, ToolIdea, TRY } from "@/components/tool/ideas/ToolIdea";
import { MergePdf } from "@/components/tool/pdf/MergePdf";
import { QrGenerator } from "@/components/tool/text/QrGenerator";
import { ToolShell } from "@/components/tool/ToolShell";

/** For the preview only, until one is chosen: a tool page in a few designs, with tools that work. */
export const metadata: Metadata = { title: "Tool pages, designs to compare", robots: { index: false, follow: false } };
export const dynamicParams = false;
export const generateStaticParams = () => DESIGNS.flatMap(([design]) => TRY.map(([tool]) => ({ design, tool })));

const TOOL = {
  "compress-image": <ToolShell slug="compress-image" />,
  "merge-pdf": <MergePdf />,
  "qr-code-generator": <QrGenerator />,
  "flowchart-maker": <FlowchartMaker />,
};

export default async function Page({ params }: { params: Promise<{ design: Design; tool: keyof typeof TOOL }> }) {
  const { design, tool } = await params;
  return (
    <ToolIdea design={design} slug={tool}>
      {TOOL[tool]}
    </ToolIdea>
  );
}
