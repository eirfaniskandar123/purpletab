import { FeedPlanner } from "@/components/tool/creator/FeedPlanner";
import { ToolPage } from "@/components/tool/ToolPage";
import { toolMetadata } from "@/lib/seo";

export const metadata = toolMetadata("feed-planner");

export default function Page() {
  return (
    <ToolPage slug="feed-planner">
      <FeedPlanner />
    </ToolPage>
  );
}
