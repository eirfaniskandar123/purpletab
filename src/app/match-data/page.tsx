import { MatchData } from "@/components/tool/data/match/MatchData";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("match-data");

export default function Page() {
  return (
    <ToolPage slug="match-data">
      <MatchData />
    </ToolPage>
  );
}
